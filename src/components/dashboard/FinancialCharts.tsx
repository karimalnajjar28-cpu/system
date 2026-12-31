import React from 'react';
import { Payment, Expense, BuildingFinancialSummary, Building } from '../../types';
import { formatCurrency } from '../../services/financialService';

interface FinancialChartsProps {
  financials: BuildingFinancialSummary;
  payments: Payment[];
  expenses: Expense[];
  building: Building;
}

export const FinancialCharts: React.FC<FinancialChartsProps> = ({
  financials,
  payments,
  expenses,
  building,
}) => {
  const currency = building.currency || '₪';

  // Group payments and expenses by month (e.g. "01", "02", "03")
  const months = [
    { key: '2026-01', label: 'يناير' },
    { key: '2026-02', label: 'فبراير' },
    { key: '2026-03', label: 'مارس' },
  ];

  const monthlyData = months.map(m => {
    const monthPayments = payments
      .filter(p => p.month === m.key || p.paymentDate.startsWith(m.key))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);

    const monthExpenses = expenses
      .filter(e => e.date.startsWith(m.key))
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);

    return {
      month: m.label,
      payments: monthPayments,
      expenses: monthExpenses,
      net: monthPayments - monthExpenses,
    };
  });

  const maxBarValue = Math.max(
    ...monthlyData.map(d => Math.max(d.payments, d.expenses)),
    1000
  );

  // Paid vs Outstanding ratio
  const totalDue = financials.totalRequired || 1;
  const paidPercent = Math.min(100, Math.round((financials.totalPaid / totalDue) * 100));
  const outstandingPercent = Math.max(0, 100 - paidPercent);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-6">
      {/* Chart 1: التحصيل والمصاريف الشهرية */}
      <div className="bg-white p-3 sm:p-6 rounded-xl sm:rounded-2xl border border-slate-200 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-4">
            <div>
              <h3 className="text-xs sm:text-base font-bold text-slate-900">التحصيل والمصاريف</h3>
              <p className="hidden sm:block text-xs text-slate-400">حركة التدفق النقدي لعام 2026</p>
            </div>
            <div className="flex items-center gap-2.5 text-[10px] sm:text-xs font-medium shrink-0">
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-xs bg-blue-600 block"></span>
                <span className="text-slate-400">تحصيل</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-xs bg-amber-500 block"></span>
                <span className="text-slate-400">مصاريف</span>
              </div>
            </div>
          </div>

          {/* Bar Chart Visualization */}
          <div className="space-y-2 sm:space-y-5 pt-0.5 sm:pt-4">
            {monthlyData.map((item, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] sm:text-xs gap-2">
                  <span className="font-bold text-slate-800">{item.month}</span>
                  <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-slate-400 tabular-nums">
                    <span>{formatCurrency(item.payments, currency)}</span>
                    <span className="text-slate-300">/</span>
                    <span>{formatCurrency(item.expenses, currency)}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="w-full bg-slate-100 h-2 sm:h-3 rounded-full overflow-hidden flex">
                    <div
                      className="bg-blue-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (item.payments / maxBarValue) * 100)}%` }}
                    />
                  </div>
                  <div className="w-full bg-slate-100 h-2 sm:h-3 rounded-full overflow-hidden flex">
                    <div
                      className="bg-amber-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (item.expenses / maxBarValue) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="hidden sm:flex mt-6 pt-4 border-t border-slate-100 items-center justify-between text-xs text-slate-400 tabular-nums">
          <span>متوسط التحصيل: {formatCurrency(Math.round(financials.totalPaid / 3), currency)}</span>
          <span className="font-semibold text-emerald-700">سيولة موجبة</span>
        </div>
      </div>

      {/* Chart 2: المدفوع مقابل المتبقي وتطور الصندوق */}
      <div className="bg-white p-3 sm:p-6 rounded-xl sm:rounded-2xl border border-slate-200 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2 sm:mb-4">
            <div>
              <h3 className="text-xs sm:text-base font-bold text-slate-900">نسبة التحصيل</h3>
              <p className="hidden sm:block text-xs text-slate-400">موقف الصندوق الحالي</p>
            </div>
            <span className="text-[11px] sm:text-xs font-bold text-blue-700 tabular-nums whitespace-nowrap shrink-0">
              {paidPercent}% تحصيل
            </span>
          </div>

          <div className="space-y-2 sm:space-y-3">
            <div className="h-4 sm:h-6 w-full bg-slate-100 rounded-lg sm:rounded-xl overflow-hidden flex p-0.5 sm:p-1 gap-1">
              <div
                style={{ width: `${paidPercent}%` }}
                className="bg-emerald-600 rounded-md sm:rounded-lg flex items-center justify-center text-[10px] sm:text-[11px] font-bold text-stone-950 transition-all duration-500 tabular-nums"
                title={`المدفوع: ${paidPercent}%`}
              >
                {paidPercent > 15 ? `${paidPercent}%` : ''}
              </div>
              <div
                style={{ width: `${outstandingPercent}%` }}
                className="bg-rose-500 rounded-md sm:rounded-lg flex items-center justify-center text-[10px] sm:text-[11px] font-bold text-white transition-all duration-500 tabular-nums"
                title={`المتبقي: ${outstandingPercent}%`}
              >
                {outstandingPercent > 15 ? `${outstandingPercent}%` : ''}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-xs tabular-nums">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0"></span>
                <span className="text-slate-400">مدفوع: <b className="text-emerald-700">{formatCurrency(financials.totalPaid, currency)}</b></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
                <span className="text-slate-400">متأخرات: <b className="text-rose-600">{formatCurrency(financials.totalOutstanding, currency)}</b></span>
              </div>
            </div>
          </div>

          <div className="hidden sm:flex mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 block">صافي الرصيد المتاح</span>
              <div className="text-xl font-black text-slate-900 tabular-nums">
                {formatCurrency(financials.netCash, currency)}
              </div>
            </div>
            <div className="text-left text-xs">
              <span className="text-emerald-700 font-bold block">✓ نشط</span>
              <span className="text-slate-400 text-[10px]">محدث لحظياً</span>
            </div>
          </div>
        </div>

        <div className="hidden sm:flex mt-6 pt-4 border-t border-slate-100 items-center justify-between text-xs text-slate-400 tabular-nums">
          <span>متأخرة: <b className="text-rose-600">{financials.overdueAccountsCount}</b></span>
          <span>ملتزمة: <b className="text-emerald-700">{financials.totalAccounts - financials.overdueAccountsCount}</b></span>
        </div>
      </div>
    </div>
  );
};
