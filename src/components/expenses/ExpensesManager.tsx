import React, { useMemo, useRef, useState } from 'react';
import { Building, Expense, ExpenseCategory } from '../../types';
import { storage } from '../../services/storageService';
import { formatCurrency } from '../../services/financialService';
import {
  EXPENSE_CATEGORIES,
  ExpenseMeta,
  InvoiceStatus,
  MAX_ATTACHMENT_BYTES,
  SAFE_IMAGE_DATA_URL_RE,
  expenseMetaService,
  exportExpensesToCsv,
} from '../../services/expenseMetaService';
import { ExpenseCharts } from './ExpenseCharts';
import {
  AlertTriangle,
  ArrowUpDown,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Droplets,
  ImagePlus,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  Repeat,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Tag,
  Trash2,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';

interface ExpensesManagerProps {
  building: Building;
  onRefresh: () => void;
}

const ARABIC_MONTH_NAMES = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

function formatMonthLabel(ym: string): string {
  const parts = ym.split('-');
  if (parts.length !== 2) return ym;
  const idx = Number(parts[1]) - 1;
  return `${ARABIC_MONTH_NAMES[idx] || parts[1]} ${parts[0]}`;
}

const CATEGORY_ICON: Record<ExpenseCategory, React.ComponentType<{ className?: string }>> = {
  electricity: Zap,
  water: Droplets,
  cleaning: Sparkles,
  maintenance: Wrench,
  elevator: ArrowUpDown,
  security: Shield,
  repairs: AlertTriangle,
  other: MoreHorizontal,
};

const CATEGORY_KEYS = Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[];

type StatusFilter = 'all' | 'paid' | 'pending' | 'recurring';

export const ExpensesManager: React.FC<ExpensesManagerProps> = ({ building, onRefresh }) => {
  const expenses = storage.getExpenses(building.id);
  const payments = storage.getPayments(building.id);
  const currency = building.currency || '₪';

  const [metaMap, setMetaMap] = useState<Record<string, ExpenseMeta>>(() =>
    expenseMetaService.getAll()
  );

  // Filters
  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Inline delete confirmation (never use window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Attachment preview lightbox
  const [previewExpense, setPreviewExpense] = useState<{
    title: string;
    receiptNumber?: string;
    date: string;
    dataUrl: string;
    fileName?: string;
  } | null>(null);

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Form states
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<number>(100);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState<ExpenseCategory>('maintenance');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [vendor, setVendor] = useState('');
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>('paid');
  const [isRecurring, setIsRecurring] = useState(false);
  const [notes, setNotes] = useState('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string | undefined>(undefined);
  const [attachmentName, setAttachmentName] = useState<string | undefined>(undefined);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach(e => {
      if (e.date && e.date.length >= 7) set.add(e.date.slice(0, 7));
    });
    return [...set].sort().reverse();
  }, [expenses]);

  // KPI metrics (scoped to selectedMonth when selected, otherwise all expenses)
  const kpiMetrics = useMemo(() => {
    const scoped =
      selectedMonth === 'all'
        ? expenses
        : expenses.filter(e => (e.date || '').startsWith(selectedMonth));

    const total = scoped.reduce((s, e) => s + e.amount, 0);

    const monthCount = new Set(
      expenses.filter(e => e.date && e.date.length >= 7).map(e => e.date.slice(0, 7))
    ).size;
    const allTotal = expenses.reduce((s, e) => s + e.amount, 0);
    const monthlyAvg = monthCount > 0 ? allTotal / monthCount : 0;

    const byCat = new Map<ExpenseCategory, number>();
    scoped.forEach(e => {
      byCat.set(e.category, (byCat.get(e.category) || 0) + e.amount);
    });
    let topCategory: { key: ExpenseCategory; amount: number; percent: number } | null = null;
    for (const [key, val] of byCat.entries()) {
      if (!topCategory || val > topCategory.amount) {
        topCategory = {
          key,
          amount: val,
          percent: total > 0 ? Math.round((val / total) * 100) : 0,
        };
      }
    }

    let pendingCount = 0;
    let pendingAmount = 0;
    let recurringCount = 0;
    scoped.forEach(e => {
      const m = metaMap[e.id];
      if (m?.invoiceStatus === 'pending') {
        pendingCount += 1;
        pendingAmount += e.amount;
      }
      if (m?.isRecurring) {
        recurringCount += 1;
      }
    });

    return {
      total,
      count: scoped.length,
      monthlyAvg,
      monthCount,
      topCategory,
      pendingCount,
      pendingAmount,
      recurringCount,
    };
  }, [expenses, metaMap, selectedMonth]);

  // Filtered table rows
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...expenses]
      .filter(e => {
        const meta = metaMap[e.id] || {};
        const matchesMonth = selectedMonth === 'all' || (e.date || '').startsWith(selectedMonth);
        const matchesCat = filterCategory === 'all' || e.category === filterCategory;
        const effectiveStatus: InvoiceStatus =
          meta.invoiceStatus === 'pending' ? 'pending' : 'paid';
        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'paid' && effectiveStatus === 'paid') ||
          (statusFilter === 'pending' && effectiveStatus === 'pending') ||
          (statusFilter === 'recurring' && Boolean(meta.isRecurring));

        const matchesSearch =
          !q ||
          e.description.toLowerCase().includes(q) ||
          (e.receiptNumber && e.receiptNumber.toLowerCase().includes(q)) ||
          (e.notes && e.notes.toLowerCase().includes(q)) ||
          (meta.vendor && meta.vendor.toLowerCase().includes(q)) ||
          (EXPENSE_CATEGORIES[e.category]?.label || '').toLowerCase().includes(q);

        return matchesMonth && matchesCat && matchesStatus && matchesSearch;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [expenses, metaMap, selectedMonth, filterCategory, statusFilter, search]);

  const totalFiltered = filtered.reduce((sum, e) => sum + e.amount, 0);
  const hasActiveFilters =
    search.trim() !== '' ||
    selectedMonth !== 'all' ||
    filterCategory !== 'all' ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setSelectedMonth('all');
    setFilterCategory('all');
    setStatusFilter('all');
  };

  const resetForm = () => {
    setEditingExpenseId(null);
    setDescription('');
    setAmount(100);
    setDate(new Date().toISOString().split('T')[0]);
    setCategory('maintenance');
    setReceiptNumber('');
    setVendor('');
    setInvoiceStatus('paid');
    setIsRecurring(false);
    setNotes('');
    setAttachmentDataUrl(undefined);
    setAttachmentName(undefined);
    setAttachmentError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    const meta = metaMap[exp.id] || {};
    setEditingExpenseId(exp.id);
    setDescription(exp.description);
    setAmount(exp.amount);
    setDate(exp.date || new Date().toISOString().split('T')[0]);
    setCategory(exp.category);
    setReceiptNumber(exp.receiptNumber || '');
    setVendor(meta.vendor || '');
    setInvoiceStatus(meta.invoiceStatus === 'pending' ? 'pending' : 'paid');
    setIsRecurring(Boolean(meta.isRecurring));
    setNotes(exp.notes || '');
    setAttachmentDataUrl(meta.attachmentDataUrl);
    setAttachmentName(meta.attachmentName);
    setAttachmentError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsModalOpen(true);
  };

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachmentError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      setAttachmentError('يرجى اختيار صورة بصيغة PNG أو JPG أو WebP أو GIF فقط.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_ATTACHMENT_BYTES) {
      setAttachmentError('حجم الصورة يتجاوز الحد المسموح (1.5 ميجابايت).');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!SAFE_IMAGE_DATA_URL_RE.test(result)) {
        setAttachmentError('تعذر قراءة الصورة بشكل آمن، يرجى تجربة صورة أخرى.');
        return;
      }
      setAttachmentDataUrl(result);
      setAttachmentName(file.name);
    };
    reader.onerror = () => {
      setAttachmentError('حدث خطأ أثناء قراءة الملف.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAttachment = () => {
    setAttachmentDataUrl(undefined);
    setAttachmentName(undefined);
    setAttachmentError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    const existing = editingExpenseId
      ? expenses.find(item => item.id === editingExpenseId)
      : undefined;

    const id = existing ? existing.id : 'exp-' + Date.now().toString(36);
    const savedExpense: Expense = {
      id,
      buildingId: building.id,
      description: description.trim(),
      amount: Math.max(0, Number(amount) || 0),
      date,
      category,
      receiptNumber: receiptNumber.trim() || existing?.receiptNumber || `EXP-${Date.now().toString().slice(-4)}`,
      notes: notes.trim(),
      createdAt: existing?.createdAt || new Date().toISOString(),
    };

    storage.saveExpense(savedExpense);
    expenseMetaService.save(id, {
      vendor,
      invoiceStatus,
      isRecurring,
      attachmentDataUrl,
      attachmentName,
    });
    setMetaMap(expenseMetaService.getAll());
    setIsModalOpen(false);
    resetForm();
    onRefresh();
  };

  const handleToggleInvoiceStatus = (id: string) => {
    const current = metaMap[id] || {};
    const nextStatus: InvoiceStatus = current.invoiceStatus === 'pending' ? 'paid' : 'pending';
    expenseMetaService.save(id, {
      ...current,
      invoiceStatus: nextStatus,
    });
    setMetaMap(expenseMetaService.getAll());
  };

  const handleConfirmDelete = (id: string) => {
    storage.deleteExpense(id);
    expenseMetaService.remove(id);
    setMetaMap(expenseMetaService.getAll());
    setConfirmDeleteId(null);
    onRefresh();
  };

  const handleExportCsv = () => {
    exportExpensesToCsv(filtered, metaMap, building.name);
  };

  const topCatCfg = kpiMetrics.topCategory
    ? EXPENSE_CATEGORIES[kpiMetrics.topCategory.key] || EXPENSE_CATEGORIES.other
    : null;

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0F172A]">
              المصاريف والفواتير الشهرية
            </h2>
            <span className="text-xs bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] font-bold px-2.5 py-0.5 rounded-full tabular-nums">
              {expenses.length} فاتورة مسجلة
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            تتبع مصاريف العمارة حسب التصنيف، إرفاق صور الفواتير، ومقارنة الإنفاق الشهري بالتحصيل.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white hover:bg-[#F8FAFC] disabled:opacity-50 disabled:cursor-not-allowed text-[#0F172A] border border-[#E2E8F0] rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#475569]" />
            <span>تصدير CSV</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] text-white rounded-xl text-xs font-bold shadow-[0_2px_8px_rgba(37,99,235,0.28)] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل مصروف / فاتورة</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#64748B]">
              {selectedMonth === 'all'
                ? 'إجمالي المصاريف'
                : `مصاريف ${formatMonthLabel(selectedMonth)}`}
            </p>
            <p className="text-2xl font-extrabold text-[#0F172A] mt-1.5 tabular-nums">
              {formatCurrency(kpiMetrics.total, currency)}
            </p>
            <p className="text-[11px] font-medium text-[#64748B] mt-1 tabular-nums">
              من {kpiMetrics.count} سند / فاتورة
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#64748B]">متوسط المصروف الشهري</p>
            <p className="text-2xl font-extrabold text-[#0F172A] mt-1.5 tabular-nums">
              {formatCurrency(Math.round(kpiMetrics.monthlyAvg), currency)}
            </p>
            <p className="text-[11px] font-medium text-[#64748B] mt-1 tabular-nums">
              محسوب عبر {kpiMetrics.monthCount || 0} {kpiMetrics.monthCount === 1 ? 'شهر' : 'أشهر'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#64748B]">أعلى تصنيف إنفاقاً</p>
            {kpiMetrics.topCategory && topCatCfg ? (
              <>
                <p className="text-lg font-extrabold text-[#0F172A] mt-1.5 truncate">
                  {topCatCfg.label}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-bold text-[#475569] tabular-nums">
                    {formatCurrency(kpiMetrics.topCategory.amount, currency)}
                  </span>
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums"
                    style={{ backgroundColor: topCatCfg.bg, color: topCatCfg.text }}
                  >
                    {kpiMetrics.topCategory.percent}%
                  </span>
                </div>
              </>
            ) : (
              <>
                <p className="text-lg font-extrabold text-[#94A3B8] mt-1.5">—</p>
                <p className="text-[11px] font-medium text-[#64748B] mt-1">لا توجد بيانات بعد</p>
              </>
            )}
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#64748B]">فواتير معلقة / متكررة</p>
            <p className="text-2xl font-extrabold text-[#0F172A] mt-1.5 tabular-nums">
              {formatCurrency(kpiMetrics.pendingAmount, currency)}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                  kpiMetrics.pendingCount > 0
                    ? 'bg-[#FEF3C7] text-[#92400E]'
                    : 'bg-[#DCFCE7] text-[#166534]'
                }`}
              >
                {kpiMetrics.pendingCount} معلقة
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EEF2FF] text-[#3730A3] tabular-nums">
                {kpiMetrics.recurringCount} متكررة
              </span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Visual Comparison & Category Donut Charts */}
      <ExpenseCharts
        expenses={expenses}
        payments={payments}
        currency={currency}
        selectedMonth={selectedMonth}
        onSelectMonth={setSelectedMonth}
        selectedCategory={filterCategory}
        onSelectCategory={setFilterCategory}
      />

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="بحث بالبيان، رقم الفاتورة، المورّد، أو التصنيف..."
              className="w-full min-h-[42px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pr-9 pl-4 text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
            />
            <Search className="w-4 h-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Month Select */}
          <div className="relative min-w-[165px]">
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              aria-label="تصفية حسب الشهر"
              className="w-full min-h-[42px] appearance-none bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pr-3.5 pl-9 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#2563EB] cursor-pointer"
            >
              <option value="all">كل الأشهر</option>
              {availableMonths.map(ym => (
                <option key={ym} value={ym}>
                  {formatMonthLabel(ym)}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Category Select */}
          <div className="relative min-w-[165px]">
            <select
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              aria-label="تصفية حسب التصنيف"
              className="w-full min-h-[42px] appearance-none bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pr-3.5 pl-9 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#2563EB] cursor-pointer"
            >
              <option value="all">كل التصنيفات</option>
              {CATEGORY_KEYS.map(key => (
                <option key={key} value={key}>
                  {EXPENSE_CATEGORIES[key].label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Filtered Sum Badge */}
          <div className="min-h-[42px] px-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold text-[#475569] whitespace-nowrap">
            <span>المعروض:</span>
            <span className="text-[#E11D48] font-extrabold tabular-nums">
              {formatCurrency(totalFiltered, currency)}
            </span>
          </div>
        </div>

        {/* Status Filter Pills + Clear Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'paid', label: 'مدفوعة' },
                { id: 'pending', label: 'بانتظار السداد' },
                { id: 'recurring', label: 'متكررة شهرياً' },
              ] as { id: StatusFilter; label: string }[]
            ).map(tab => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>مسح الفلاتر</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Card List View */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white p-8 rounded-[16px] border border-[#E2E8F0] text-center space-y-2">
            <Receipt className="w-8 h-8 text-[#CBD5E1] mx-auto" />
            <p className="text-xs font-semibold text-[#64748B]">
              لا توجد مصاريف مطابقة لمعايير التصفية الحالية.
            </p>
          </div>
        ) : (
          filtered.map(exp => {
            const meta = metaMap[exp.id] || {};
            const cfg = EXPENSE_CATEGORIES[exp.category] || EXPENSE_CATEGORIES.other;
            const Icon = CATEGORY_ICON[exp.category] || MoreHorizontal;
            const isPending = meta.invoiceStatus === 'pending';
            const confirmingDelete = confirmDeleteId === exp.id;

            return (
              <div
                key={exp.id}
                className="bg-white p-4 rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border"
                    style={{ backgroundColor: cfg.bg, color: cfg.text, borderColor: cfg.border }}
                  >
                    <Icon className="w-3 h-3" />
                    {cfg.label}
                  </span>
                  <span className="text-base font-extrabold text-[#0F172A] tabular-nums">
                    {formatCurrency(exp.amount, currency)}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[#0F172A]">{exp.description}</h4>
                  {meta.vendor && (
                    <p className="text-xs text-[#64748B] mt-0.5">المورّد: {meta.vendor}</p>
                  )}
                  {exp.notes && (
                    <p className="text-xs text-[#475569] mt-1.5 bg-[#F8FAFC] p-2 rounded-lg border border-[#E2E8F0]/70">
                      {exp.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleInvoiceStatus(exp.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                      isPending
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : 'bg-[#DCFCE7] text-[#166534]'
                    }`}
                  >
                    {isPending ? (
                      <>
                        <Clock className="w-3 h-3" />
                        بانتظار السداد
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        مدفوعة
                      </>
                    )}
                  </button>

                  {meta.isRecurring && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EEF2FF] text-[#3730A3]">
                      <Repeat className="w-3 h-3" />
                      متكررة
                    </span>
                  )}

                  {meta.attachmentDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewExpense({
                          title: exp.description,
                          receiptNumber: exp.receiptNumber,
                          date: exp.date,
                          dataUrl: meta.attachmentDataUrl!,
                          fileName: meta.attachmentName,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#2563EB] cursor-pointer"
                    >
                      <Paperclip className="w-3 h-3" />
                      عرض المرفق
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#F1F5F9] text-xs text-[#64748B]">
                  <div className="flex items-center gap-2">
                    <bdi dir="ltr" className="tabular-nums font-medium">
                      {exp.date}
                    </bdi>
                    {exp.receiptNumber && (
                      <bdi dir="ltr" className="text-[11px] font-mono text-[#475569]">
                        #{exp.receiptNumber}
                      </bdi>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {confirmingDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(exp.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer"
                        >
                          تأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#475569] text-[11px] font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(exp)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-[#475569] hover:text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                          title="تعديل الفاتورة"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(exp.id)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                          title="حذف المصروف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#F8FAFC] text-[#475569] font-bold border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3.5 px-4">السند / التاريخ</th>
                <th className="py-3.5 px-4">البيان والمورّد</th>
                <th className="py-3.5 px-4">التصنيف</th>
                <th className="py-3.5 px-4">الحالة</th>
                <th className="py-3.5 px-4 text-center">المرفق</th>
                <th className="py-3.5 px-4">المبلغ</th>
                <th className="py-3.5 px-4 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-[#64748B]">
                      <Receipt className="w-9 h-9 text-[#CBD5E1]" />
                      <p className="text-sm font-bold text-[#475569]">
                        لا توجد مصاريف مطابقة للبحث
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        جرّب مسح الفلاتر أو تسجيل فاتورة جديدة للعمارة.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(exp => {
                  const meta = metaMap[exp.id] || {};
                  const cfg = EXPENSE_CATEGORIES[exp.category] || EXPENSE_CATEGORIES.other;
                  const Icon = CATEGORY_ICON[exp.category] || MoreHorizontal;
                  const isPending = meta.invoiceStatus === 'pending';
                  const confirmingDelete = confirmDeleteId === exp.id;

                  return (
                    <tr
                      key={exp.id}
                      className="hover:bg-[#F8FAFC] transition-colors align-middle"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-[#0F172A]">
                          <bdi dir="ltr">{exp.receiptNumber || '—'}</bdi>
                        </div>
                        <div className="text-[11px] text-[#64748B] tabular-nums mt-0.5">
                          <bdi dir="ltr">{exp.date}</bdi>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-[260px]">
                        <div className="font-bold text-[#0F172A] leading-snug">
                          {exp.description}
                        </div>
                        {(meta.vendor || exp.notes) && (
                          <div className="text-[11px] text-[#64748B] mt-0.5 truncate">
                            {meta.vendor ? `المورّد: ${meta.vendor}` : exp.notes}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border"
                          style={{
                            backgroundColor: cfg.bg,
                            color: cfg.text,
                            borderColor: cfg.border,
                          }}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          {cfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleInvoiceStatus(exp.id)}
                            title={isPending ? 'اضغط لتحديدها كمدفوعة' : 'اضغط لتحديدها كمعلقة'}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-opacity hover:opacity-85 cursor-pointer ${
                              isPending
                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                : 'bg-[#DCFCE7] text-[#166534]'
                            }`}
                          >
                            {isPending ? (
                              <>
                                <Clock className="w-3 h-3" />
                                بانتظار السداد
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                مدفوعة
                              </>
                            )}
                          </button>

                          {meta.isRecurring && (
                            <span
                              title="فاتورة شهرية متكررة"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold bg-[#EEF2FF] text-[#3730A3]"
                            >
                              <Repeat className="w-3 h-3" />
                              متكرر
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {meta.attachmentDataUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewExpense({
                                title: exp.description,
                                receiptNumber: exp.receiptNumber,
                                date: exp.date,
                                dataUrl: meta.attachmentDataUrl!,
                                fileName: meta.attachmentName,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] text-[11px] font-bold transition-colors cursor-pointer"
                            title="معاينة صورة الفاتورة"
                          >
                            <img
                              src={meta.attachmentDataUrl}
                              alt="معاينة الفاتورة"
                              className="w-5 h-5 rounded object-cover border border-white"
                            />
                            <span>عرض</span>
                          </button>
                        ) : (
                          <span className="text-[#CBD5E1]">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap font-extrabold text-[#0F172A] tabular-nums">
                        {formatCurrency(exp.amount, currency)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {confirmingDelete ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(exp.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-[11px] font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(exp)}
                              className="w-8 h-8 flex items-center justify-center text-[#64748B] hover:text-[#2563EB] hover:bg-[#EFF6FF] rounded-lg transition-colors cursor-pointer"
                              title="تعديل الفاتورة"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(exp.id)}
                              className="w-8 h-8 flex items-center justify-center text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
                              title="حذف المصروف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Expense & Invoice Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4 bg-[#0F172A]/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingExpenseId ? 'تعديل مصروف / فاتورة' : 'تسجيل مصروف / فاتورة جديدة'}
        >
          <div className="bg-white rounded-t-3xl md:rounded-[20px] shadow-2xl border border-[#E2E8F0] w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <div>
                <h3 className="font-extrabold text-[#0F172A] text-sm sm:text-base">
                  {editingExpenseId ? 'تعديل بيانات المصروف / الفاتورة' : 'تسجيل مصروف / فاتورة جديدة'}
                </h3>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  اختر التصنيف، الحالة، وأرفق صورة الفاتورة لتوثيق الصندوق.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
                className="w-9 h-9 flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 rounded-xl transition-colors cursor-pointer"
                aria-label="إغلاق النافذة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                  بيان المصروف (الوصف) *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="مثال: فاتورة كهرباء المصعد، تنظيف الدرج، صيانة مضخة المياه..."
                  className="w-full min-h-[42px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              {/* Visual Category Picker Grid */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-2">
                  التصنيف *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {CATEGORY_KEYS.map(key => {
                    const cfg = EXPENSE_CATEGORIES[key];
                    const Icon = CATEGORY_ICON[key];
                    const selected = category === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCategory(key)}
                        style={
                          selected
                            ? {
                                backgroundColor: cfg.bg,
                                borderColor: cfg.color,
                                color: cfg.text,
                              }
                            : undefined
                        }
                        className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          selected
                            ? 'ring-2 ring-offset-1 ring-[#2563EB]/20'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-white hover:border-[#CBD5E1]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Amount & Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    المبلغ ({currency}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="any"
                    value={amount}
                    onChange={e => setAmount(Number(e.target.value))}
                    className="w-full min-h-[42px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold text-[#0F172A] tabular-nums focus:outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    تاريخ الفاتورة *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    dir="ltr"
                    className="w-full min-h-[42px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
              </div>

              {/* Receipt Number & Vendor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    رقم الفاتورة / السند
                  </label>
                  <input
                    type="text"
                    value={receiptNumber}
                    onChange={e => setReceiptNumber(e.target.value)}
                    placeholder="اختياري (INV-204)"
                    dir="rtl"
                    className="w-full min-h-[42px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs font-mono text-[#0F172A] text-right focus:outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    الجهة / المورّد
                  </label>
                  <input
                    type="text"
                    value={vendor}
                    onChange={e => setVendor(e.target.value)}
                    placeholder="مثال: شركة الكهرباء، الفني أحمد..."
                    className="w-full min-h-[42px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
              </div>

              {/* Invoice Status & Recurring Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    حالة السداد
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 bg-[#F1F5F9] p-1 rounded-xl border border-[#E2E8F0]">
                    <button
                      type="button"
                      onClick={() => setInvoiceStatus('paid')}
                      className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        invoiceStatus === 'paid'
                          ? 'bg-[#DCFCE7] text-[#166534] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      مدفوعة
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvoiceStatus('pending')}
                      className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        invoiceStatus === 'pending'
                          ? 'bg-[#FEF3C7] text-[#92400E] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      بانتظار السداد
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    تكرار الفاتورة
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsRecurring(prev => !prev)}
                    className={`w-full min-h-[42px] px-3 rounded-xl border flex items-center justify-between text-xs font-bold transition-colors cursor-pointer ${
                      isRecurring
                        ? 'bg-[#EEF2FF] border-[#818CF8] text-[#3730A3]'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Repeat className="w-3.5 h-3.5" />
                      فاتورة شهرية متكررة
                    </span>
                    <span
                      className={`w-8 h-4.5 rounded-full relative transition-colors ${
                        isRecurring ? 'bg-[#4F46E5]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-all ${
                          isRecurring ? 'left-0.5' : 'right-0.5'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>

              {/* Invoice Image Attachment */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                  إرفاق صورة الفاتورة / السند (اختياري)
                </label>

                {attachmentDataUrl ? (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={attachmentDataUrl}
                        alt="معاينة صورة الفاتورة"
                        className="w-14 h-14 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">
                          {attachmentName || 'صورة الفاتورة المرفقة'}
                        </p>
                        <p className="text-[11px] text-[#0D9488] font-semibold mt-0.5">
                          جاهزة للحفظ مع السند
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveAttachment}
                      className="px-2.5 py-1.5 rounded-lg bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      إزالة
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl border-2 border-dashed border-[#CBD5E1] hover:border-[#2563EB] bg-[#F8FAFC] hover:bg-[#EFF6FF]/40 transition-colors cursor-pointer text-center">
                    <ImagePlus className="w-6 h-6 text-[#64748B]" />
                    <span className="text-xs font-bold text-[#0F172A]">
                      اضغط لرفع صورة الفاتورة أو الإيصال
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      PNG, JPG, WebP أو GIF — بحد أقصى 1.5 ميجابايت
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleAttachmentChange}
                      className="hidden"
                    />
                  </label>
                )}

                {attachmentError && (
                  <p className="text-xs font-semibold text-[#DC2626] mt-1.5">{attachmentError}</p>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                  ملاحظات إضافية
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="تفاصيل الصيانة، رقم الضمان، أو أي توضيح إضافي..."
                  className="w-full min-h-[42px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    resetForm();
                  }}
                  className="min-h-[42px] px-4 py-2 border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-6 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-bold shadow-[0_2px_8px_rgba(37,99,235,0.28)] cursor-pointer"
                >
                  {editingExpenseId ? 'حفظ التعديلات' : 'حفظ الفاتورة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attachment Lightbox Modal */}
      {previewExpense && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="معاينة مرفق الفاتورة"
          onClick={() => setPreviewExpense(null)}
        >
          <div
            className="bg-white rounded-[20px] border border-[#E2E8F0] shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-[#0F172A] truncate">
                  {previewExpense.title}
                </h4>
                <p className="text-[11px] text-[#64748B] mt-0.5 flex items-center gap-2">
                  {previewExpense.receiptNumber && (
                    <bdi dir="ltr" className="font-mono">
                      #{previewExpense.receiptNumber}
                    </bdi>
                  )}
                  <bdi dir="ltr">{previewExpense.date}</bdi>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewExpense.dataUrl}
                  download={previewExpense.fileName || `invoice-${previewExpense.receiptNumber || 'attachment'}.png`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewExpense(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0] cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-[#F1F5F9] overflow-auto flex items-center justify-center">
              <img
                src={previewExpense.dataUrl}
                alt={previewExpense.title}
                className="max-h-[68vh] w-auto rounded-xl shadow-md border border-[#E2E8F0]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
