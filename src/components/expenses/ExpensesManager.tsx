import React, { useState } from 'react';
import { Expense, Building, ExpenseCategory } from '../../types';
import { storage } from '../../services/storageService';
import { formatCurrency } from '../../services/financialService';
import { 
  TrendingDown, 
  Plus, 
  Search, 
  Trash2, 
  X, 
  Calendar,
  FileText
} from 'lucide-react';

interface ExpensesManagerProps {
  building: Building;
  onRefresh: () => void;
}

export const ExpensesManager: React.FC<ExpensesManagerProps> = ({ building, onRefresh }) => {
  const expenses = storage.getExpenses(building.id);
  const currency = building.currency || '₪';

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form states
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<number>(100);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState<ExpenseCategory>('maintenance');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [notes, setNotes] = useState('');

  const categoryLabels: Record<ExpenseCategory, string> = {
    electricity: 'كهرباء',
    water: 'ماء',
    cleaning: 'تنظيف',
    maintenance: 'صيانة عامة',
    elevator: 'مصعد',
    security: 'حراسة',
    repairs: 'إصلاحات طارئة',
    other: 'أخرى',
  };

  const openAddModal = () => {
    setDescription('');
    setAmount(100);
    setDate(new Date().toISOString().split('T')[0]);
    setCategory('maintenance');
    setReceiptNumber('');
    setNotes('');
    setIsAddModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    const newExpense: Expense = {
      id: 'exp-' + Date.now().toString(36),
      buildingId: building.id,
      description: description.trim(),
      amount: Number(amount) || 0,
      date,
      category,
      receiptNumber: receiptNumber.trim() || `EXP-${Date.now().toString().slice(-4)}`,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    storage.saveExpense(newExpense);
    setIsAddModalOpen(false);
    onRefresh();
  };

  const handleDelete = (id: string, desc: string) => {
    if (confirm(`هل أنت متأكد من حذف المصروف "${desc}"؟`)) {
      storage.deleteExpense(id);
      onRefresh();
    }
  };

  const filtered = expenses.filter(e => {
    const matchesSearch =
      e.description.toLowerCase().includes(search.toLowerCase()) ||
      (e.receiptNumber && e.receiptNumber.toLowerCase().includes(search.toLowerCase())) ||
      (e.notes && e.notes.toLowerCase().includes(search.toLowerCase()));

    const matchesCat = filterCategory === 'all' || e.category === filterCategory;
    return matchesSearch && matchesCat;
  });

  const totalFiltered = filtered.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">سجل المصاريف ونفقات المبنى</h2>
            <span className="text-xs bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full">
              {expenses.length} مصروف مسجل
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            توثيق فواتير الصيانة، الكهرباء، نظافة الدرج، وإصلاحات المصعد لحفظ أموال الصندوق.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>تسجيل مصروف جديد</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="بحث بوصف المصروف، رقم الفاتورة، أو الملاحظات..."
            className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-4 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 transition-colors"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
            className="flex-1 sm:flex-none min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-amber-500"
          >
            <option value="all">كافة التصنيفات</option>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <div className="bg-slate-100 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 whitespace-nowrap min-h-[44px] flex items-center">
            المجموع: <span className="text-rose-600 mr-1 font-mono">{formatCurrency(totalFiltered, currency)}</span>
          </div>
        </div>
      </div>

      {/* Mobile Card List View */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
            لا توجد مصاريف مطابقة لمعايير البحث.
          </div>
        ) : (
          filtered.map(exp => (
            <div key={exp.id} className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                  {categoryLabels[exp.category] || exp.category}
                </span>
                <span className="text-sm font-black text-rose-600">
                  {formatCurrency(exp.amount, currency)}
                </span>
              </div>

              <div>
                <h4 className="text-sm font-bold text-slate-900">{exp.description}</h4>
                {exp.notes && (
                  <p className="text-xs text-slate-500 mt-1 bg-slate-50 p-2 rounded-lg">
                    {exp.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-400 font-mono">
                <span>{exp.date}</span>
                <div className="flex items-center gap-2">
                  {exp.receiptNumber && (
                    <span className="text-slate-500 text-[11px]">#{exp.receiptNumber}</span>
                  )}
                  <button
                    onClick={() => handleDelete(exp.id, exp.description)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">رقم السند/الفاتورة</th>
                <th className="py-3.5 px-4">بيان المصروف</th>
                <th className="py-3.5 px-4">التصنيف</th>
                <th className="py-3.5 px-4">المبلغ المنفق</th>
                <th className="py-3.5 px-4">تاريخ الصرف</th>
                <th className="py-3.5 px-4">ملاحظات</th>
                <th className="py-3.5 px-4 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    لا توجد مصاريف مطابقة لمعايير البحث.
                  </td>
                </tr>
              ) : (
                filtered.map(exp => (
                  <tr key={exp.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                      {exp.receiptNumber || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {exp.description}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                        {categoryLabels[exp.category] || exp.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-black text-rose-600">
                      {formatCurrency(exp.amount, currency)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono">
                      {exp.date}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 max-w-xs truncate">
                      {exp.notes || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleDelete(exp.id, exp.description)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center mx-auto text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="حذف المصروف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Expense Modal (Touch-friendly Bottom Sheet on Mobile) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom md:zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">تسجيل سند صرف / مصروف جديد</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  بيان المصروف (الوصف) *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="مثال: فاتورة كهرباء المصعد لشهر مارس، تبديل لمبات الدرج..."
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    المبلغ المنفق ({currency}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={amount}
                    onChange={e => setAmount(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 font-black focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    تصنيف المصروف *
                  </label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 font-bold focus:outline-none focus:border-amber-500"
                  >
                    {Object.entries(categoryLabels).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    تاريخ الصرف *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم الفاتورة أو السند
                  </label>
                  <input
                    type="text"
                    value={receiptNumber}
                    onChange={e => setReceiptNumber(e.target.value)}
                    placeholder="اختياري (مثال: INV-104)"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ملاحظات إضافية أو اسم الفني/الجهة
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="مثال: تم الدفع لشركة صيانة المصاعد، يشمل كفالة شهرين..."
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                >
                  حفظ المصروف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
