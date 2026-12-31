import React, { useState } from 'react';
import { Payment, Building, Account, PaymentMethod } from '../../types';
import { storage } from '../../services/storageService';
import { formatCurrency, generateReceiptNumber } from '../../services/financialService';
import { ReceiptModal } from './ReceiptModal';
import { 
  CreditCard, 
  Plus, 
  Search, 
  Eye, 
  Trash2, 
  X,
  FileSpreadsheet,
  CheckCircle2,
  Calendar,
  MessageCircle,
  FileText
} from 'lucide-react';

interface PaymentsManagerProps {
  building: Building;
  onRefresh: () => void;
  onOpenExcelImport: () => void;
}

export const PaymentsManager: React.FC<PaymentsManagerProps> = ({
  building,
  onRefresh,
  onOpenExcelImport,
}) => {
  const payments = storage.getPayments(building.id);
  const accounts = storage.getAccounts(building.id);
  const currency = building.currency || '₪';

  const [search, setSearch] = useState('');
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterMethod, setFilterMethod] = useState<string>('all');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState<Payment | null>(null);

  // Form states
  const [accountId, setAccountId] = useState('');
  const [month, setMonth] = useState('2026-03');
  const [amount, setAmount] = useState<number>(building.defaultSubscription || 150);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');

  const openAddModal = () => {
    const firstAcc = accounts[0];
    setAccountId(firstAcc?.id || '');
    setAmount(firstAcc?.monthlySubscription || building.defaultSubscription || 150);
    setMonth('2026-03');
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setPaymentMethod('cash');
    setNotes('');
    setIsAddModalOpen(true);
  };

  const handleAccountChange = (id: string) => {
    setAccountId(id);
    const acc = accounts.find(a => a.id === id);
    if (acc) {
      setAmount(acc.monthlySubscription);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const acc = accounts.find(a => a.id === accountId);
    if (!acc) {
      alert('يرجى اختيار الحساب أو الساكن.');
      return;
    }

    const receiptNum = generateReceiptNumber(payments.length + 1);

    const newPayment: Payment = {
      id: 'pay-' + Date.now().toString(36),
      buildingId: building.id,
      unitId: acc.unitId,
      accountId: acc.id,
      residentName: acc.name,
      unitNumber: acc.unitNumber,
      month,
      amount: Number(amount) || 0,
      paymentDate,
      paymentMethod,
      receiptNumber: receiptNum,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    storage.savePayment(newPayment);
    setIsAddModalOpen(false);
    onRefresh();

    // Automatically open receipt for immediate printing or WhatsApp sharing
    setSelectedReceiptPayment(newPayment);
  };

  const handleDelete = (id: string, num: string) => {
    if (confirm(`هل أنت متأكد من حذف الدفعة ذات الإيصال رقم "${num}"؟`)) {
      storage.deletePayment(id);
      onRefresh();
    }
  };

  const methodLabels: Record<PaymentMethod, string> = {
    cash: 'نقداً',
    bank_transfer: 'تحويل بنكي',
    electronic: 'دفع إلكتروني',
    other: 'أخرى',
  };

  const filtered = payments.filter(p => {
    const matchesSearch =
      p.residentName.toLowerCase().includes(search.toLowerCase()) ||
      p.unitNumber.toLowerCase().includes(search.toLowerCase()) ||
      p.receiptNumber.toLowerCase().includes(search.toLowerCase());

    const matchesMonth = filterMonth === 'all' || p.month === filterMonth;
    const matchesMethod = filterMethod === 'all' || p.paymentMethod === filterMethod;

    return matchesSearch && matchesMonth && matchesMethod;
  });

  const monthsList = Array.from(new Set(payments.map(p => p.month))).sort().reverse();

  return (
    <div className="space-y-4 sm:space-y-6">
      
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">سجل دفعات الاشتراكات</h2>
            <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
              {payments.length} دفعة
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            توثيق الدفعات وإصدار إيصالات السداد الرسمية وإرسالها فوراً عبر واتساب.
          </p>
        </div>

        <div className="flex items-center gap-2 pt-2 sm:pt-0">
          <button
            onClick={onOpenExcelImport}
            className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition-all"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>استيراد Excel</span>
          </button>

          <button
            onClick={openAddModal}
            className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل دفعة جديدة</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="بحث باسم الساكن، رقم الوحدة، أو رقم الإيصال..."
            className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-4 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 transition-colors"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterMonth}
            onChange={e => setFilterMonth(e.target.value)}
            className="flex-1 sm:flex-none min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-amber-500"
          >
            <option value="all">كافة الشهور</option>
            {monthsList.map(m => (
              <option key={m} value={m}>
                شهر {m}
              </option>
            ))}
          </select>

          <select
            value={filterMethod}
            onChange={e => setFilterMethod(e.target.value)}
            className="flex-1 sm:flex-none min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-amber-500"
          >
            <option value="all">كافة طرق الدفع</option>
            <option value="cash">نقداً</option>
            <option value="bank_transfer">تحويل بنكي</option>
            <option value="electronic">دفع إلكتروني</option>
            <option value="other">أخرى</option>
          </select>
        </div>
      </div>

      {/* Mobile Card List View (Strictly touches, zero horizontal scroll) */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
            لا توجد دفعات مطابقة لمعايير البحث.
          </div>
        ) : (
          filtered.map(p => (
            <div key={p.id} className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                  {p.receiptNumber}
                </span>
                <span className="text-sm font-black text-emerald-600">
                  {formatCurrency(p.amount, currency)}
                </span>
              </div>

              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{p.residentName}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    وحدة <b className="text-slate-700">{p.unitNumber}</b> · شهر {p.month}
                  </p>
                </div>
                <span className="text-[11px] font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                  {methodLabels[p.paymentMethod] || 'نقداً'}
                </span>
              </div>

              {p.notes && (
                <p className="text-xs text-slate-500 bg-slate-50 p-2 rounded-lg">
                  {p.notes}
                </p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-400 font-mono">
                <span>{p.paymentDate}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setSelectedReceiptPayment(p)}
                    className="min-h-[40px] px-3 bg-amber-50 text-amber-900 font-bold rounded-lg flex items-center gap-1 text-xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>عرض الإيصال</span>
                  </button>
                  <button
                    onClick={() => handleDelete(p.id, p.receiptNumber)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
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
                <th className="py-3.5 px-4">رقم الإيصال</th>
                <th className="py-3.5 px-4">الساكن / المستفيد</th>
                <th className="py-3.5 px-4">الوحدة</th>
                <th className="py-3.5 px-4">عن شهر</th>
                <th className="py-3.5 px-4">المبلغ المستلم</th>
                <th className="py-3.5 px-4">طريقة الدفع</th>
                <th className="py-3.5 px-4">تاريخ السند</th>
                <th className="py-3.5 px-4">ملاحظات</th>
                <th className="py-3.5 px-4 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    لا توجد دفعات مطابقة لمعايير البحث.
                  </td>
                </tr>
              ) : (
                filtered.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-amber-700">
                      {p.receiptNumber}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {p.residentName}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {p.unitNumber}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono">
                      {p.month}
                    </td>
                    <td className="py-3.5 px-4 font-black text-slate-900">
                      {formatCurrency(p.amount, currency)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                        {methodLabels[p.paymentMethod] || 'نقداً'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono">
                      {p.paymentDate}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 max-w-xs truncate">
                      {p.notes || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setSelectedReceiptPayment(p)}
                          className="min-h-[36px] px-2.5 py-1 text-slate-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition-colors flex items-center gap-1 font-semibold text-[11px] cursor-pointer"
                          title="عرض الإيصال والطباعة والمشاركة"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>الإيصال</span>
                        </button>
                        <button
                          onClick={() => handleDelete(p.id, p.receiptNumber)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="حذف الدفعة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Payment Modal (Touch-friendly Bottom Sheet on Mobile) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom md:zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">تسجيل دفعة اشتراك جديدة</h3>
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
                  الوحدة / الساكن أو المحل *
                </label>
                <select
                  required
                  value={accountId}
                  onChange={e => handleAccountChange(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 font-bold focus:outline-none focus:border-amber-500"
                >
                  <option value="">-- اختر الساكن أو المحل --</option>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} - وحدة {acc.unitNumber} ({acc.type === 'shop' ? 'محل' : 'شقة'}) - اشتراك: {acc.monthlySubscription} {currency}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    عن شهر (السنة-الشهر) *
                  </label>
                  <input
                    type="month"
                    required
                    value={month}
                    onChange={e => setMonth(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    المبلغ المستلم ({currency}) *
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
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    تاريخ السند *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={e => setPaymentDate(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    طريقة الدفع *
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-bold focus:outline-none focus:border-amber-500"
                  >
                    <option value="cash">نقداً</option>
                    <option value="bank_transfer">تحويل بنكي</option>
                    <option value="electronic">دفع إلكتروني (محفظة)</option>
                    <option value="other">شيك / أخرى</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ملاحظات أو تفاصيل إضافية
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="مثال: تسليم باليد، رقم الحوالة، أو دفعة مقدمة..."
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
                  className="min-h-[44px] px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                >
                  حفظ السند وإصدار الإيصال
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Modal for Print or WhatsApp */}
      {selectedReceiptPayment && (
        <ReceiptModal
          payment={selectedReceiptPayment}
          building={building}
          isOpen={!!selectedReceiptPayment}
          onClose={() => setSelectedReceiptPayment(null)}
        />
      )}
    </div>
  );
};
