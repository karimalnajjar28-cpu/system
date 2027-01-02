import { Expense, ExpenseCategory } from '../types';

export type InvoiceStatus = 'paid' | 'pending';

export interface ExpenseMeta {
  vendor?: string;
  invoiceStatus?: InvoiceStatus;
  isRecurring?: boolean;
  attachmentDataUrl?: string;
  attachmentName?: string;
}

const META_STORAGE_KEY = 'sandoqi_expense_meta_v1';

export interface CategoryConfig {
  label: string;
  color: string;
  bg: string;
  text: string;
  border: string;
}

export const EXPENSE_CATEGORIES: Record<ExpenseCategory, CategoryConfig> = {
  electricity: {
    label: 'كهرباء',
    color: '#2563EB',
    bg: '#EFF6FF',
    text: '#1D4ED8',
    border: '#BFDBFE',
  },
  water: {
    label: 'ماء',
    color: '#0EA5E9',
    bg: '#F0F9FF',
    text: '#0369A1',
    border: '#BAE6FD',
  },
  cleaning: {
    label: 'تنظيف',
    color: '#0D9488',
    bg: '#F0FDFA',
    text: '#0F766E',
    border: '#99F6E4',
  },
  maintenance: {
    label: 'صيانة عامة',
    color: '#D97706',
    bg: '#FFFBEB',
    text: '#92400E',
    border: '#FDE68A',
  },
  elevator: {
    label: 'مصعد',
    color: '#4F46E5',
    bg: '#EEF2FF',
    text: '#3730A3',
    border: '#C7D2FE',
  },
  security: {
    label: 'حراسة وأمن',
    color: '#16A34A',
    bg: '#DCFCE7',
    text: '#166534',
    border: '#BBF7D0',
  },
  repairs: {
    label: 'إصلاحات طارئة',
    color: '#DC2626',
    bg: '#FEE2E2',
    text: '#991B1B',
    border: '#FECACA',
  },
  other: {
    label: 'أخرى',
    color: '#64748B',
    bg: '#F1F5F9',
    text: '#334155',
    border: '#CBD5E1',
  },
};

export const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
export const MAX_ATTACHMENT_BYTES = 1.5 * 1024 * 1024; // 1.5 MB

function readAllMeta(): Record<string, ExpenseMeta> {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ExpenseMeta>) : {};
  } catch {
    return {};
  }
}

function writeAllMeta(map: Record<string, ExpenseMeta>): void {
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(map));
  } catch (e) {
    console.error('Failed to persist expense metadata:', e);
  }
}

export const expenseMetaService = {
  getAll(): Record<string, ExpenseMeta> {
    return readAllMeta();
  },

  get(expenseId: string): ExpenseMeta {
    return readAllMeta()[expenseId] || {};
  },

  save(expenseId: string, meta: ExpenseMeta): void {
    const all = readAllMeta();
    const safeAttachment =
      meta.attachmentDataUrl && SAFE_IMAGE_DATA_URL_RE.test(meta.attachmentDataUrl)
        ? meta.attachmentDataUrl
        : undefined;
    all[expenseId] = {
      vendor: meta.vendor?.trim() || undefined,
      invoiceStatus: meta.invoiceStatus === 'pending' ? 'pending' : 'paid',
      isRecurring: Boolean(meta.isRecurring),
      attachmentDataUrl: safeAttachment,
      attachmentName: safeAttachment ? meta.attachmentName?.slice(0, 120) : undefined,
    };
    writeAllMeta(all);
  },

  remove(expenseId: string): void {
    const all = readAllMeta();
    if (expenseId in all) {
      delete all[expenseId];
      writeAllMeta(all);
    }
  },
};

export function exportExpensesToCsv(
  expenses: Expense[],
  metaMap: Record<string, ExpenseMeta>,
  buildingName: string
): void {
  const header = ['رقم السند', 'التاريخ', 'البيان', 'التصنيف', 'المبلغ', 'الجهة/المورّد', 'الحالة', 'متكرر', 'ملاحظات'];
  const escapeCsv = (val: string | number | undefined) => {
    const str = String(val ?? '').replaceAll('"', '""');
    return `"${str}"`;
  };
  const rows = expenses.map(e => {
    const meta = metaMap[e.id] || {};
    return [
      escapeCsv(e.receiptNumber || ''),
      escapeCsv(e.date),
      escapeCsv(e.description),
      escapeCsv(EXPENSE_CATEGORIES[e.category]?.label || e.category),
      escapeCsv(e.amount),
      escapeCsv(meta.vendor || ''),
      escapeCsv(meta.invoiceStatus === 'pending' ? 'بانتظار السداد' : 'مدفوعة'),
      escapeCsv(meta.isRecurring ? 'نعم' : 'لا'),
      escapeCsv(e.notes || ''),
    ].join(',');
  });
  const csv = `\uFEFF${header.map(escapeCsv).join(',')}\n${rows.join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = buildingName.replace(/[^a-zA-Z0-9\u0600-\u06FF_-]/g, '-');
  link.href = url;
  link.download = `expenses-${safeName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}
