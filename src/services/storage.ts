import { Expense, BudgetConfig, UserSettings, CategoryInfo } from '../types/expense';
import { CATEGORIES } from '../constants/categories';

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

const DEFAULT_SETTINGS: UserSettings = {
  currency: '₹',
  monthlyBudget: 0,
  userName: 'User',
  viewMode: 'all',
};

/**
 * Helper to prevent CSV formula injection (=, +, -, @)
 */
function escapeCSVCell(val: string): string {
  const str = val || '';
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${sanitized.replace(/"/g, '""')}"`;
}

/**
 * Generates CSV string with formula injection protection and columns: date, title, category, amount, payment method, notes
 */
export function generateCSV(expenses: Expense[], currencySymbol: string): string {
  const headers = ['date', 'title', 'category', 'amount', 'payment method', 'notes'];
  const rows = expenses.map(e => [
    e.date,
    escapeCSVCell(e.title),
    escapeCSVCell(e.category),
    e.amount.toFixed(2),
    escapeCSVCell(e.paymentMethod),
    escapeCSVCell(e.notes || ''),
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

/**
 * Downloads a CSV file to device storage
 */
export function downloadCSVFile(expenses: Expense[], currencySymbol: string, filename = 'spendwise-expenses.csv') {
  const csvContent = '\uFEFF' + generateCSV(expenses, currencySymbol); // UTF-8 BOM
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
