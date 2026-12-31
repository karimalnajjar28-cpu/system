import React, { useState } from 'react';
import { Account, Building, Payment } from '../../types';
import { storage } from '../../services/storageService';
import { formatCurrency, generateAccountMonthlyStatements } from '../../services/financialService';
import { exportToExcel } from '../../services/exportService';
import { 
  FileText, 
  Search, 
  Printer, 
  FileSpreadsheet,
  User, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Layers, 
  Home, 
  Store 
} from 'lucide-react';

interface StatementsManagerProps {
  building: Building;
  initialAccountId?: string;
}

export const StatementsManager: React.FC<StatementsManagerProps> = ({
  building,
  initialAccountId,
}) => {
  const accounts = storage.getAccounts(building.id);
  const payments = storage.getPayments(building.id);
  const currency = building.currency || '₪';

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    initialAccountId || accounts[0]?.id || ''
  );
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);

  const monthlyStatements = selectedAccount
    ? generateAccountMonthlyStatements(selectedAccount, payments, selectedYear)
    : [];

  const filteredStatements = monthlyStatements.filter(st => {
    if (filterStatus === 'paid') return st.status === 'مسدد';
    if (filterStatus === 'overdue') return st.status === 'متأخر';
    if (filterStatus === 'partial') return st.status === 'غير مكتمل';
    return true;
  });

  const totalRequired = filteredStatements.reduce((sum, s) => sum + s.required, 0);
  const totalPaid = filteredStatements.reduce((sum, s) => sum + s.paid, 0);
  const totalOutstanding = filteredStatements.reduce((sum, s) => sum + s.outstanding, 0);

  const handlePrint = () => {
    window.print();
  };

  const handleExcel = () => {
    if (!selectedAccount) return;
    exportToExcel(
      `كشف-${selectedAccount.name}-${selectedYear}`,
      'كشف الحساب',
      [
        { header: 'الشهر', value: st => st.month },
        { header: 'المطلوب', value: st => st.required },
        { header: 'المدفوع', value: st => st.paid },
        { header: 'المتبقي', value: st => st.outstanding },
        { header: 'الحالة', value: st => st.status },
      ],
      filteredStatements,
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs no-print">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-800">كشوفات الحسابات الشهرية</h2>
            <span className="text-xs bg-blue-100 text-blue-900 font-bold px-2 py-0.5 rounded-md">
              كشف تفصيلي رسمي
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            متابعة دقيقة لكل شهر بالدين والمطلوب والمدفوع والمتبقي لكل شقة أو محل في <span className="font-semibold text-slate-700">{building.name}</span>.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0"
        >
          <Printer className="w-4 h-4" />
          طباعة كشف الحساب
        </button>
        <button
          onClick={handleExcel}
          disabled={!selectedAccount}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-emerald-700 rounded-xl text-xs font-bold transition-all shrink-0 disabled:opacity-50"
        >
          <FileSpreadsheet className="w-4 h-4" />
          تصدير Excel
        </button>
      </div>

      {/* Account Selector & Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3 no-print">
        <div className="flex-1 w-full">
          <label className="block text-[11px] font-bold text-slate-500 mb-1">اختر الحساب / الساكن</label>
          <select
            value={selectedAccountId}
            onChange={e => setSelectedAccountId(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:border-amber-500"
          >
            {accounts.map(a => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.unitNumber}) - {a.type === 'shop' ? 'محل' : 'شقة'}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full md:w-44">
          <label className="block text-[11px] font-bold text-slate-500 mb-1">السنة المالية</label>
          <select
            value={selectedYear}
            onChange={e => setSelectedYear(parseInt(e.target.value) || 2026)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
          >
            <option value={2026}>2026 (العام الحالي)</option>
            <option value={2025}>2025</option>
            <option value={2027}>2027</option>
          </select>
        </div>

        <div className="w-full md:w-44">
          <label className="block text-[11px] font-bold text-slate-500 mb-1">تصفية حسب الحالة</label>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل الأشهر</option>
            <option value="paid">مسددة بالكامل</option>
            <option value="overdue">متأخرة / لم تسدد</option>
            <option value="partial">دفع جزئي</option>
          </select>
        </div>
      </div>

      {/* Account Info Header (Visible in print too) */}
      {selectedAccount && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-700">
                {selectedAccount.type === 'shop' ? <Store className="w-6 h-6" /> : <Home className="w-6 h-6" />}
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedAccount.name}</h3>
                <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                  <span>الوحدة: <b>{selectedAccount.unitNumber}</b></span>
                  <span>·</span>
                  <span>الطابق: <b>{selectedAccount.floor === 0 ? 'الأرضي' : selectedAccount.floor}</b></span>
                  <span>·</span>
                  <span>النوع: <b>{selectedAccount.type === 'shop' ? 'محل تجاري' : 'شقة سكنية'}</b></span>
                  <span>·</span>
                  <span>المبنى: <b>{building.name}</b></span>
                </div>
              </div>
            </div>

            <div className="text-left">
              <span className="text-xs text-slate-400 block mb-0.5">قيمة الاشتراك الشهري</span>
              <span className="text-xl font-black text-slate-900">
                {formatCurrency(selectedAccount.monthlySubscription, currency)}
              </span>
            </div>
          </div>

          {/* Totals Summary */}
          <div className="grid grid-cols-3 gap-4 pt-4 text-center">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[11px] text-slate-500 block">إجمالي المطلوب للعام</span>
              <span className="text-base font-bold text-slate-900">{formatCurrency(totalRequired, currency)}</span>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
              <span className="text-[11px] text-emerald-700 block">إجمالي المدفوع</span>
              <span className="text-base font-bold text-emerald-800">{formatCurrency(totalPaid, currency)}</span>
            </div>
            <div className="p-3 bg-rose-50 rounded-xl border border-rose-100">
              <span className="text-[11px] text-rose-700 block">إجمالي المتأخرات</span>
              <span className="text-base font-bold text-rose-800">{formatCurrency(totalOutstanding, currency)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Statement Breakdown Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">الشهر</th>
                <th className="py-3.5 px-4">المبلغ المطلوب</th>
                <th className="py-3.5 px-4">المبلغ المدفوع</th>
                <th className="py-3.5 px-4">المتبقي (المتأخرات)</th>
                <th className="py-3.5 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStatements.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    لا توجد بيانات لهذا الحساب.
                  </td>
                </tr>
              ) : (
                filteredStatements.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      {row.month}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {formatCurrency(row.required, currency)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700">
                      {formatCurrency(row.paid, currency)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`font-bold ${row.outstanding > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                        {formatCurrency(row.outstanding, currency)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {row.status === 'مسدد' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3 h-3" />
                          مسدد
                        </span>
                      ) : row.status === 'غير مكتمل' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                          <Clock className="w-3 h-3" />
                          دفع جزئي
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                          <Clock className="w-3 h-3" />
                          متأخر
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
