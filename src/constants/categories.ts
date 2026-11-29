import { CategoryInfo } from '../types/expense';

export const CATEGORIES: CategoryInfo[] = [];

export const PAYMENT_METHODS: { id: string; label: string }[] = [
  { id: 'upi', label: 'UPI' },
  { id: 'cash', label: 'Cash' },
  { id: 'card', label: 'Card' },
  { id: 'bank_transfer', label: 'Bank transfer' },
  { id: 'other', label: 'Other' },
];
