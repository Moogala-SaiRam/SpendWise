import { supabase } from '../lib/supabase';
import { Expense, PaymentMethod, CategoryInfo, BudgetConfig } from '../types/expense';

export interface DBRowCategory {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export interface DBRowExpense {
  id: string;
  user_id: string;
  title: string;
  amount: number; // paise
  category_id: string;
  date: string;
  payment_method: PaymentMethod;
  notes: string | null;
  created_at: number;
}

export interface DBRowMonthlySettings {
  id: string;
  user_id: string;
  month: string;
  salary: number; // paise
  savings_target: number; // paise
}

export interface DBRowCategoryBudget {
  id: string;
  user_id: string;
  month: string;
  category_id: string;
  budget_limit: number; // paise
}

/**
 * Fetch categories for user
 */
export async function dbFetchCategories(userId: string): Promise<CategoryInfo[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', userId)
    .order('name', { ascending: true });

  if (error) {
    console.error('Error fetching categories:', error);
    throw error;
  }

  return (data || []).map((row: DBRowCategory) => ({
    id: row.id,
    name: row.name,
    icon: 'Tag',
    color: '#10b981',
    textColor: 'text-emerald-600 dark:text-emerald-400',
    bgLight: 'bg-emerald-500/10 dark:bg-emerald-500/20',
  }));
}

/**
 * Create category (case-insensitive duplicate check)
 */
export async function dbCreateCategory(userId: string, name: string): Promise<CategoryInfo> {
  if (!supabase) throw new Error('Supabase not initialized');
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Category name cannot be blank.');

  const { data, error } = await supabase
    .from('categories')
    .insert({ user_id: userId, name: trimmed })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Category "${trimmed}" already exists.`);
    }
    throw error;
  }

  return {
    id: data.id,
    name: data.name,
    icon: 'Tag',
    color: '#10b981',
    textColor: 'text-emerald-600 dark:text-emerald-400',
    bgLight: 'bg-emerald-500/10 dark:bg-emerald-500/20',
  };
}

/**
 * Rename category
 */
export async function dbRenameCategory(userId: string, categoryId: string, newName: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not initialized');
  const trimmed = newName.trim();
  if (!trimmed) throw new Error('Category name cannot be blank.');

  const { error } = await supabase
    .from('categories')
    .update({ name: trimmed })
    .eq('id', categoryId)
    .eq('user_id', userId);

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Category "${trimmed}" already exists.`);
    }
    throw error;
  }
}

/**
 * Delete category (blocked if used by expenses due to FK ON DELETE RESTRICT)
 */
export async function dbDeleteCategory(userId: string, categoryId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not initialized');

  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', categoryId)
    .eq('user_id', userId);

  if (error) {
    if (error.code === '23503') {
      throw new Error('Cannot delete category because it has expenses linked to it.');
    }
    throw error;
  }
}

/**
 * Fetch expenses
 */
export async function dbFetchExpenses(userId: string, categoriesMap: Map<string, string>): Promise<Expense[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false });

  if (error) {
    console.error('Error fetching expenses:', error);
    throw error;
  }

  return (data || []).map((row: DBRowExpense) => ({
    id: row.id,
    title: row.title,
    amount: row.amount / 100, // convert paise to rupees
    category: categoriesMap.get(row.category_id) || 'General',
    categoryId: row.category_id,
    date: row.date,
    paymentMethod: row.payment_method,
    notes: row.notes || undefined,
    createdAt: row.created_at,
  }));
}

/**
 * Save expense (amount converted to integer paise)
 */
export async function dbSaveExpense(
  userId: string,
  expense: Omit<Expense, 'id' | 'createdAt'> & { categoryId: string },
  existingId?: string
): Promise<Expense> {
  if (!supabase) throw new Error('Supabase not initialized');

  const amountPaise = Math.round(expense.amount * 100);
  if (amountPaise <= 0) throw new Error('Amount must be greater than 0.');

  const payload = {
    user_id: userId,
    title: expense.title.trim(),
    amount: amountPaise,
    category_id: expense.categoryId,
    date: expense.date,
    payment_method: expense.paymentMethod,
    notes: expense.notes?.trim() || null,
  };

  if (existingId) {
    const { data, error } = await supabase
      .from('expenses')
      .update(payload)
      .eq('id', existingId)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) throw error;
    return {
      id: data.id,
      title: data.title,
      amount: data.amount / 100,
      category: '',
      categoryId: data.category_id,
      date: data.date,
      paymentMethod: data.payment_method,
      notes: data.notes || undefined,
      createdAt: data.created_at,
    };
  } else {
    const { data, error } = await supabase
      .from('expenses')
      .insert({
        ...payload,
        created_at: Date.now(),
      })
      .select()
      .single();

    if (error) throw error;
    return {
      id: data.id,
      title: data.title,
      amount: data.amount / 100,
      category: '',
      categoryId: data.category_id,
      date: data.date,
      paymentMethod: data.payment_method,
      notes: data.notes || undefined,
      createdAt: data.created_at,
    };
  }
}

/**
 * Delete expense
 */
export async function dbDeleteExpense(userId: string, expenseId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase not initialized');
  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', expenseId)
    .eq('user_id', userId);

  if (error) throw error;
}

/**
 * Fetch monthly settings (salary & target)
 */
export async function dbFetchMonthlySettings(userId: string, month: string) {
  if (!supabase) return { salary: 0, savingsTarget: 0 };
  const { data, error } = await supabase
    .from('monthly_settings')
    .select('*')
    .eq('user_id', userId)
    .eq('month', month)
    .maybeSingle();

  if (error) {
    console.error('Error fetching monthly settings:', error);
    return { salary: 0, savingsTarget: 0 };
  }

  if (!data) return { salary: 0, savingsTarget: 0 };
  return {
    salary: (data.salary || 0) / 100,
    savingsTarget: (data.savings_target || 0) / 100,
  };
}

/**
 * Save monthly settings (salary & target in integer paise)
 */
export async function dbSaveMonthlySettings(userId: string, month: string, salary: number, savingsTarget: number) {
  if (!supabase) throw new Error('Supabase not initialized');
  const salaryPaise = Math.round(salary * 100);
  const targetPaise = Math.round(savingsTarget * 100);

  const { error } = await supabase
    .from('monthly_settings')
    .upsert(
      {
        user_id: userId,
        month,
        salary: salaryPaise,
        savings_target: targetPaise,
      },
      { onConflict: 'user_id,month' }
    );

  if (error) throw error;
}

/**
 * Fetch category budgets for a month
 */
export async function dbFetchCategoryBudgets(userId: string, month: string): Promise<Record<string, number>> {
  if (!supabase) return {};
  const { data, error } = await supabase
    .from('category_budgets')
    .select('*')
    .eq('user_id', userId)
    .eq('month', month);

  if (error) {
    console.error('Error fetching budgets:', error);
    return {};
  }

  const result: Record<string, number> = {};
  (data || []).forEach((row: DBRowCategoryBudget) => {
    result[row.category_id] = row.budget_limit / 100; // paise to rupees
  });
  return result;
}

/**
 * Save category budgets for a month (limits in integer paise)
 */
export async function dbSaveCategoryBudgets(
  userId: string,
  month: string,
  categoryBudgets: Record<string, number>
) {
  if (!supabase) throw new Error('Supabase not initialized');

  // Upsert or delete zero limits
  for (const [categoryId, limitRupees] of Object.entries(categoryBudgets)) {
    const limitPaise = Math.round(limitRupees * 100);
    if (limitPaise > 0) {
      await supabase.from('category_budgets').upsert(
        {
          user_id: userId,
          month,
          category_id: categoryId,
          budget_limit: limitPaise,
        },
        { onConflict: 'user_id,month,category_id' }
      );
    } else {
      await supabase
        .from('category_budgets')
        .delete()
        .eq('user_id', userId)
        .eq('month', month)
        .eq('category_id', categoryId);
    }
  }
}
