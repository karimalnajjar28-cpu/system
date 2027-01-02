import React, { useMemo, useState } from 'react';
import { Expense, ExpenseCategory, Payment } from '../../types';
import { formatCurrency } from '../../services/financialService';
import { EXPENSE_CATEGORIES } from '../../services/expenseMetaService';
import { BarChart3, TrendingUp, PieChart } from 'lucide-react';

interface ExpenseChartsProps {
  expenses: Expense[];
  payments: Payment[];
  currency: string;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

const ARABIC_MONTH_SHORT = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

function formatMonthShort(ym: string): string {
  const parts = ym.split('-');
  if (parts.length !== 2) return ym;
  const idx = Number(parts[1]) - 1;
  return ARABIC_MONTH_SHORT[idx] || ym;
}

export const ExpenseCharts: React.FC<ExpenseChartsProps> = ({
  expenses,
  payments,
  currency,
  selectedMonth,
  onSelectMonth,
  selectedCategory,
  onSelectCategory,
}) => {
  const [chartMode, setChartMode] = useState<'bar' | 'area'>('bar');
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  // Build ordered monthly series combining expenses & payments
  const monthlySeries = useMemo(() => {
    const monthsSet = new Set<string>();
    expenses.forEach(e => {
      if (e.date && e.date.length >= 7) monthsSet.add(e.date.slice(0, 7));
    });
    payments.forEach(p => {
      if (p.month && p.month.length >= 7) monthsSet.add(p.month.slice(0, 7));
      else if (p.paymentDate && p.paymentDate.length >= 7) monthsSet.add(p.paymentDate.slice(0, 7));
    });

    if (monthsSet.size === 0) {
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        monthsSet.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      }
    }

    const sortedMonths = [...monthsSet].sort().slice(-6);
    // Ensure at least 6 points for a clean balanced chart
    while (sortedMonths.length < 6) {
      const first = sortedMonths[0];
      const [y, m] = first.split('-').map(Number);
      const prev = new Date(y, m - 2, 1);
      sortedMonths.unshift(`${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`);
    }

    return sortedMonths.map(ym => {
      const expTotal = expenses
        .filter(e => (e.date || '').startsWith(ym))
        .reduce((s, e) => s + e.amount, 0);
      const colTotal = payments
        .filter(p => (p.month || p.paymentDate || '').startsWith(ym))
        .reduce((s, p) => s + p.amount, 0);
      return {
        month: ym,
        label: formatMonthShort(ym),
        expenses: expTotal,
        collections: colTotal,
      };
    });
  }, [expenses, payments]);

  const maxVal = Math.max(
    100,
    ...monthlySeries.map(m => Math.max(m.expenses, m.collections))
  );

  // Category breakdown (filtered by selectedMonth when active)
  const categoryBreakdown = useMemo(() => {
    const scoped =
      selectedMonth === 'all'
        ? expenses
        : expenses.filter(e => (e.date || '').startsWith(selectedMonth));

    const totals = new Map<ExpenseCategory, number>();
    let grand = 0;
    for (const e of scoped) {
      totals.set(e.category, (totals.get(e.category) || 0) + e.amount);
      grand += e.amount;
    }

    return {
      grandTotal: grand,
      items: [...totals.entries()]
        .map(([category, amount]) => ({
          category,
          amount,
          percent: grand > 0 ? Math.round((amount / grand) * 100) : 0,
          cfg: EXPENSE_CATEGORIES[category] || EXPENSE_CATEGORIES.other,
        }))
        .sort((a, b) => b.amount - a.amount),
    };
  }, [expenses, selectedMonth]);

  // Donut segments geometry
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningOffset = 0;

  // RTL Area chart geometry
  const chartW = 560;
  const chartH = 190;
  const padX = chartW / 12; // Align each data point directly with the center of its 6-column month label
  const padTop = 18;
  const padBottom = 16;
  const usableH = chartH - padTop - padBottom;
  const stepX =
    monthlySeries.length > 1 ? (chartW - padX * 2) / (monthlySeries.length - 1) : 0;

  const toPoint = (val: number, idx: number) => ({
    x: chartW - padX - idx * stepX, // RTL aligned with month labels
    y: padTop + usableH - (val / maxVal) * usableH,
  });

  const buildPath = (values: number[]) =>
    values
      .map((v, i) => {
        const pt = toPoint(v, i);
        return `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`;
      })
      .join(' ');

  const buildArea = (values: number[]) => {
    const first = toPoint(values[0], 0);
    const last = toPoint(values[values.length - 1], values.length - 1);
    return `${buildPath(values)} L ${last.x} ${chartH - padBottom} L ${first.x} ${chartH - padBottom} Z`;
  };

  const activeMonthPoint =
    monthlySeries.find(m => m.month === hoveredMonth) ||
    monthlySeries.find(m => m.month === selectedMonth) ||
    null;

  // Month-over-month delta for expenses
  const momDelta = useMemo(() => {
    const nonZero = monthlySeries.filter(m => m.expenses > 0);
    if (nonZero.length < 2) return null;
    const prev = nonZero[nonZero.length - 2].expenses;
    const curr = nonZero[nonZero.length - 1].expenses;
    if (prev <= 0) return null;
    return Math.round(((curr - prev) / prev) * 100);
  }, [monthlySeries]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
      {/* Right (65% -> 8 cols): Monthly Comparison Chart */}
      <div className="xl:col-span-8 bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                المقارنة الشهرية: المصاريف مقابل التحصيل
              </h3>
              {momDelta !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 ${
                    momDelta <= 0
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEE2E2] text-[#991B1B]'
                  }`}
                >
                  {momDelta > 0 ? `+${momDelta}%` : `${momDelta}%`} عن الشهر السابق
                </span>
              )}
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              اضغط على أي شهر لتصفية جدول الفواتير والتصنيفات مباشرةً
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
                تحصيل
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E11D48]" />
                مصاريف
              </span>
            </div>

            <div className="inline-flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-xl border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setChartMode('bar')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  chartMode === 'bar' ? 'bg-white text-[#2563EB] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>أعمدة</span>
              </button>
              <button
                type="button"
                onClick={() => setChartMode('area')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  chartMode === 'area' ? 'bg-white text-[#2563EB] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>منحنى</span>
              </button>
            </div>
          </div>
        </div>

        {/* Chart Area */}
        <div className="space-y-2">
          {chartMode === 'bar' ? (
            <div className="grid grid-cols-6 gap-2 sm:gap-4 h-[196px] items-end pt-4 px-1">
              {monthlySeries.map(item => {
                const expH = Math.max(item.expenses > 0 ? 6 : 2, Math.round((item.expenses / maxVal) * 150));
                const colH = Math.max(item.collections > 0 ? 6 : 2, Math.round((item.collections / maxVal) * 150));
                const isSelected = selectedMonth === item.month;
                return (
                  <button
                    key={item.month}
                    type="button"
                    onMouseEnter={() => setHoveredMonth(item.month)}
                    onMouseLeave={() => setHoveredMonth(null)}
                    onClick={() => onSelectMonth(isSelected ? 'all' : item.month)}
                    className={`flex flex-col items-center justify-end gap-2 h-full rounded-xl p-1.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#EFF6FF] ring-1 ring-[#BFDBFE]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-end justify-center gap-1 sm:gap-1.5 w-full h-[152px]">
                      <div
                        style={{ height: `${colH}px` }}
                        title={`تحصيل ${item.label}: ${formatCurrency(item.collections, currency)}`}
                        className="w-3 sm:w-5 rounded-t-md bg-[#2563EB] transition-all duration-300"
                      />
                      <div
                        style={{ height: `${expH}px` }}
                        title={`مصاريف ${item.label}: ${formatCurrency(item.expenses, currency)}`}
                        className="w-3 sm:w-5 rounded-t-md bg-[#E11D48] transition-all duration-300"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="w-full h-[196px]">
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="expColGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="expOutGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E11D48" stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {[0.25, 0.5, 0.75, 1].map(ratio => {
                  const y = padTop + usableH * (1 - ratio);
                  return (
                    <line
                      key={ratio}
                      x1={padX}
                      y1={y}
                      x2={chartW - padX}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray="4 4"
                    />
                  );
                })}

                <path
                  d={buildArea(monthlySeries.map(m => m.collections))}
                  fill="url(#expColGrad)"
                />
                <path
                  d={buildPath(monthlySeries.map(m => m.collections))}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                <path
                  d={buildArea(monthlySeries.map(m => m.expenses))}
                  fill="url(#expOutGrad)"
                />
                <path
                  d={buildPath(monthlySeries.map(m => m.expenses))}
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {monthlySeries.map((m, i) => {
                  const cPt = toPoint(m.collections, i);
                  const ePt = toPoint(m.expenses, i);
                  const isSelected = selectedMonth === m.month;
                  return (
                    <g
                      key={m.month}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredMonth(m.month)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      onClick={() => onSelectMonth(isSelected ? 'all' : m.month)}
                    >
                      <rect
                        x={cPt.x - 28}
                        y={padTop}
                        width={56}
                        height={usableH}
                        fill={isSelected ? 'rgba(37, 99, 235, 0.06)' : 'transparent'}
                        rx={8}
                      />
                      <circle cx={cPt.x} cy={cPt.y} r={isSelected ? 6 : 4.5} fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.5" />
                      <circle cx={ePt.x} cy={ePt.y} r={isSelected ? 6 : 4.5} fill="#FFFFFF" stroke="#E11D48" strokeWidth="2.5" />
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Month labels row */}
          <div className="grid grid-cols-6 gap-2 text-center text-[11px] font-bold">
            {monthlySeries.map(m => {
              const isSelected = selectedMonth === m.month;
              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => onSelectMonth(isSelected ? 'all' : m.month)}
                  className={`py-1 rounded-lg transition-colors cursor-pointer ${
                    isSelected ? 'text-[#2563EB] bg-[#EFF6FF]' : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer info strip */}
        <div className="pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-xs">
          {activeMonthPoint ? (
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="font-extrabold text-[#0F172A]">{activeMonthPoint.label}:</span>
              <span className="text-[#2563EB] font-bold">
                تحصيل: {formatCurrency(activeMonthPoint.collections, currency)}
              </span>
              <span className="text-[#E11D48] font-bold">
                مصاريف: {formatCurrency(activeMonthPoint.expenses, currency)}
              </span>
              <span
                className={`font-extrabold ${
                  activeMonthPoint.collections - activeMonthPoint.expenses >= 0
                    ? 'text-[#0D9488]'
                    : 'text-[#991B1B]'
                }`}
              >
                الفارق: {formatCurrency(activeMonthPoint.collections - activeMonthPoint.expenses, currency)}
              </span>
            </div>
          ) : (
            <div className="text-[#64748B]">
              اضغط على أي شهر لمشاهدة تفاصيل التحصيل والمصاريف وتصفية الجدول.
            </div>
          )}

          {selectedMonth !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectMonth('all')}
              className="text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
            >
              عرض كل الأشهر
            </button>
          )}
        </div>
      </div>

      {/* Left (35% -> 4 cols): Category Distribution Donut */}
      <div className="xl:col-span-4 bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
              توزيع المصاريف حسب التصنيف
            </h3>
            <p className="text-xs text-[#64748B]">
              {selectedMonth === 'all' ? 'كافة الأشهر المسجلة' : `شهر ${formatMonthShort(selectedMonth)}`}
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#475569] flex items-center justify-center shrink-0">
            <PieChart className="w-4 h-4" />
          </div>
        </div>

        {categoryBreakdown.items.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-xs text-[#64748B] py-10">
            لا توجد مصاريف في هذه الفترة.
          </div>
        ) : (
          <div className="flex flex-col gap-4 flex-1">
            {/* Donut SVG */}
            <div className="relative w-36 h-36 mx-auto shrink-0">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={donutRadius}
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="16"
                />
                {categoryBreakdown.items.map(seg => {
                  const segLen = (seg.amount / categoryBreakdown.grandTotal) * donutCircumference;
                  const dashOffset = -runningOffset;
                  runningOffset += segLen;
                  const active = selectedCategory === seg.category;
                  return (
                    <circle
                      key={seg.category}
                      cx="70"
                      cy="70"
                      r={donutRadius}
                      fill="none"
                      stroke={seg.cfg.color}
                      strokeWidth={active ? 20 : 16}
                      strokeDasharray={`${segLen} ${donutCircumference}`}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-300 cursor-pointer"
                      onClick={() =>
                        onSelectCategory(selectedCategory === seg.category ? 'all' : seg.category)
                      }
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[10px] font-semibold text-[#64748B]">الإجمالي</span>
                <span className="text-sm font-extrabold text-[#0F172A] tabular-nums leading-tight">
                  {formatCurrency(categoryBreakdown.grandTotal, currency)}
                </span>
              </div>
            </div>

            {/* Interactive Legend Bars */}
            <div className="space-y-2">
              {categoryBreakdown.items.map(item => {
                const active = selectedCategory === item.category;
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => onSelectCategory(active ? 'all' : item.category)}
                    className={`w-full text-right p-2 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] border-[#93C5FD]'
                        : 'bg-[#F8FAFC] border-transparent hover:border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs gap-2 mb-1">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.cfg.color }}
                        />
                        {item.cfg.label}
                      </span>
                      <span className="font-bold text-[#475569] tabular-nums shrink-0">
                        {formatCurrency(item.amount, currency)} · {item.percent}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#E2E8F0]/70 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${item.percent}%`, backgroundColor: item.cfg.color }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
