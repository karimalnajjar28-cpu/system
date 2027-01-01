import React, { useMemo, useState } from 'react';
import { Payment, Expense, BuildingFinancialSummary, Building, Unit } from '../../types';
import { formatCurrency } from '../../services/financialService';
import { storage } from '../../services/storageService';
import { BarChart3, TrendingUp, Home, Wrench, CheckCircle2, DoorOpen } from 'lucide-react';

interface FinancialChartsProps {
  financials: BuildingFinancialSummary;
  payments: Payment[];
  expenses: Expense[];
  building: Building;
  buildings: Building[];
  onSelectBuilding: (id: string) => void;
}

const MONTH_LABELS: Record<string, string> = {
  '01': 'يناير',
  '02': 'فبراير',
  '03': 'مارس',
  '04': 'أبريل',
  '05': 'مايو',
  '06': 'يونيو',
  '07': 'يوليو',
  '08': 'أغسطس',
  '09': 'سبتمبر',
  '10': 'أكتوبر',
  '11': 'نوفمبر',
  '12': 'ديسمبر',
};

export const FinancialCharts: React.FC<FinancialChartsProps> = ({
  financials,
  payments,
  expenses,
  building,
  buildings,
  onSelectBuilding,
}) => {
  const currency = building.currency || '₪';
  const [chartType, setChartType] = useState<'bar' | 'area'>('bar');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);

  // Build real monthly series from payments & expenses (ensure at least 6 months for clean visualization)
  const monthlyData = useMemo(() => {
    const keys = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'];
    const foundKeys = new Set<string>(keys);
    payments.forEach(p => {
      const k = (p.month || p.paymentDate || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(k)) foundKeys.add(k);
    });
    expenses.forEach(e => {
      const k = (e.date || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(k)) foundKeys.add(k);
    });
    const sorted = Array.from(foundKeys).sort().slice(-6);
    return sorted.map(k => {
      const monthPayments = payments
        .filter(p => (p.month || '').slice(0, 7) === k || (p.paymentDate || '').slice(0, 7) === k)
        .reduce((s, p) => s + (Number(p.amount) || 0), 0);
      const monthExpenses = expenses
        .filter(e => (e.date || '').slice(0, 7) === k)
        .reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const mm = k.slice(5, 7);
      return {
        key: k,
        label: MONTH_LABELS[mm] || k,
        payments: monthPayments,
        expenses: monthExpenses,
      };
    });
  }, [payments, expenses]);

  const maxVal = Math.max(
    ...monthlyData.map(d => Math.max(d.payments, d.expenses)),
    500
  );

  // Building units for the interactive unit grid
  const units: Unit[] = storage.getUnits(building.id);
  const selectedUnit = units.find(u => u.id === selectedUnitId) || null;
  const occupiedCount = units.filter(u => u.status === 'occupied').length;
  const vacantCount = units.filter(u => u.status === 'vacant').length;
  const maintCount = units.filter(u => u.status === 'maintenance').length;

  // Area chart geometry (SVG viewBox 600x200)
  const chartW = 600;
  const chartH = 190;
  const padX = 28;
  const padY = 18;
  const stepX = monthlyData.length > 1 ? (chartW - padX * 2) / (monthlyData.length - 1) : 0;

  const toPoint = (idx: number, val: number) => ({
    x: chartW - padX - idx * stepX,
    y: chartH - padY - (val / maxVal) * (chartH - padY * 2),
  });

  const payPoints = monthlyData.map((d, i) => toPoint(i, d.payments));
  const expPoints = monthlyData.map((d, i) => toPoint(i, d.expenses));

  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    return pts.reduce((acc, p, i) => {
      if (i === 0) return `M ${p.x},${p.y}`;
      const prev = pts[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `${acc} C ${cx},${prev.y} ${cx},${p.y} ${p.x},${p.y}`;
    }, '');
  };

  const payLine = buildSmoothPath(payPoints);
  const payArea = payPoints.length > 0
    ? `${payLine} L ${payPoints[payPoints.length - 1].x},${chartH - padY} L ${payPoints[0].x},${chartH - padY} Z`
    : '';
  const expLine = buildSmoothPath(expPoints);
  const expArea = expPoints.length > 0
    ? `${expLine} L ${expPoints[expPoints.length - 1].x},${chartH - padY} L ${expPoints[0].x},${chartH - padY} Z`
    : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* Right (65% — 8 cols in RTL): Interactive Monthly Collection Chart */}
      <div className="lg:col-span-8 bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">تحصيل الاشتراكات الشهري</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              مقارنة التحصيل الفعلي والمصاريف لعمارة {building.name}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Legend */}
            <div className="hidden sm:flex items-center gap-3 text-xs font-medium text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB]" />
                تحصيل
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0D9488]" />
                مصاريف
              </span>
            </div>

            {/* Chart type segmented control */}
            <div className="inline-flex items-center bg-[#F1F5F9] p-1 rounded-xl border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  chartType === 'bar'
                    ? 'bg-white text-[#2563EB] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>أعمدة</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType('area')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  chartType === 'area'
                    ? 'bg-white text-[#2563EB] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>منحنى</span>
              </button>
            </div>
          </div>
        </div>

        {/* Visualization Area */}
        <div className="relative w-full min-h-[220px] flex flex-col justify-end">
          {/* Interactive Tooltip */}
          {hoveredIdx !== null && monthlyData[hoveredIdx] && (
            <div className="mb-3 sm:mb-0 sm:absolute sm:top-0 sm:left-0 z-10 bg-[#0F172A] text-white text-xs rounded-xl px-3 py-2 shadow-lg flex items-center gap-4 tabular-nums">
              <span className="font-bold text-blue-300">{monthlyData[hoveredIdx].label}</span>
              <span>تحصيل: <b>{formatCurrency(monthlyData[hoveredIdx].payments, currency)}</b></span>
              <span>مصاريف: <b className="text-teal-300">{formatCurrency(monthlyData[hoveredIdx].expenses, currency)}</b></span>
            </div>
          )}

          {chartType === 'bar' ? (
            <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-[210px] pt-8 border-b border-[#E2E8F0]">
              {monthlyData.map((item, idx) => {
                const payH = item.payments > 0 ? Math.max(8, Math.round((item.payments / maxVal) * 100)) : 2;
                const expH = item.expenses > 0 ? Math.max(8, Math.round((item.expenses / maxVal) * 100)) : 2;
                const isHovered = hoveredIdx === idx;
                return (
                  <div
                    key={item.key}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className={`h-full flex flex-col items-center justify-end gap-2 px-1 rounded-t-xl transition-colors cursor-pointer ${
                      isHovered ? 'bg-[#F8FAFC]' : ''
                    }`}
                  >
                    <div className="w-full h-full flex items-end justify-center gap-1 sm:gap-1.5">
                      <div
                        className="w-3 sm:w-5 bg-[#2563EB] rounded-t-md transition-all duration-300 hover:brightness-110"
                        style={{ height: `${payH}%` }}
                        title={`تحصيل ${item.label}: ${formatCurrency(item.payments, currency)}`}
                      />
                      <div
                        className="w-3 sm:w-5 bg-[#0D9488] rounded-t-md transition-all duration-300 hover:brightness-110"
                        style={{ height: `${expH}%` }}
                        title={`مصاريف ${item.label}: ${formatCurrency(item.expenses, currency)}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="w-full h-[210px]">
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-full overflow-visible" role="img" aria-label="رسم بياني لتحصيل الاشتراكات الشهري">
                <defs>
                  <linearGradient id="blueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="tealAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0D9488" stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#0D9488" stopOpacity="0.01" />
                  </linearGradient>
                </defs>
                {[0.25, 0.5, 0.75, 1].map(ratio => {
                  const y = chartH - padY - ratio * (chartH - padY * 2);
                  return (
                    <line
                      key={ratio}
                      x1={padX}
                      x2={chartW - padX}
                      y1={y}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray="4 4"
                    />
                  );
                })}
                <path d={expArea} fill="url(#tealAreaGrad)" />
                <path d={expLine} fill="none" stroke="#0D9488" strokeWidth="2.5" strokeLinecap="round" />
                <path d={payArea} fill="url(#blueAreaGrad)" />
                <path d={payLine} fill="none" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" />
                {payPoints.map((p, i) => (
                  <g
                    key={monthlyData[i].key}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <circle cx={p.x} cy={p.y} r={hoveredIdx === i ? 6 : 4} fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.5" />
                    <circle cx={expPoints[i].x} cy={expPoints[i].y} r={hoveredIdx === i ? 5.5 : 3.5} fill="#FFFFFF" stroke="#0D9488" strokeWidth="2" />
                    <rect x={p.x - 24} y={0} width={48} height={chartH} fill="transparent" />
                  </g>
                ))}
              </svg>
            </div>
          )}

          {/* Month labels */}
          <div className="grid grid-cols-6 gap-2 sm:gap-4 mt-2.5 text-center text-[11px] font-semibold text-[#64748B]">
            {monthlyData.map((m, idx) => (
              <span
                key={m.key}
                className={hoveredIdx === idx ? 'text-[#2563EB] font-bold' : ''}
              >
                {m.label}
              </span>
            ))}
          </div>
        </div>

        {/* Chart Footer Summary */}
        <div className="mt-5 pt-4 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
          <div className="flex items-center gap-4 text-[#64748B]">
            <span>إجمالي التحصيل: <b className="text-[#0F172A]">{formatCurrency(financials.totalPaid, currency)}</b></span>
            <span>إجمالي المصاريف: <b className="text-[#0F172A]">{formatCurrency(financials.totalExpenses, currency)}</b></span>
          </div>
          <span className="px-2.5 py-1 rounded-full font-bold bg-[#DCFCE7] text-[#166534]">
            صافي الصندوق: {formatCurrency(financials.netCash, currency)}
          </span>
        </div>
      </div>

      {/* Left (35% — 4 cols in RTL): Interactive Building Unit Status Grid */}
      <div className="lg:col-span-4 bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">حالة شقق العمارة</h3>
              <p className="text-xs text-[#64748B] mt-0.5">اختر مبنى أو وحدة لعرض التفاصيل</p>
            </div>
            <span className="text-xs font-bold text-[#0F172A] bg-[#F1F5F9] px-2.5 py-1 rounded-lg tabular-nums">
              {units.length} وحدة
            </span>
          </div>

          {/* Building Quick Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
            {buildings.map(b => {
              const active = b.id === building.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedUnitId(null);
                    onSelectBuilding(b.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer border ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-between text-[11px] font-semibold pt-1">
            <span className="inline-flex items-center gap-1.5 text-[#166534]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#DCFCE7] border border-[#86EFAC]" />
              مؤجرة ({occupiedCount})
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#92400E]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FEF3C7] border border-[#FCD34D]" />
              صيانة ({maintCount})
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#991B1B]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FEE2E2] border border-[#FCA5A5]" />
              شاغرة ({vacantCount})
            </span>
          </div>

          {/* Visual Unit Boxes Grid */}
          {units.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1]">
              لا توجد وحدات مسجلة في هذا المبنى بعد.
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 pt-1 max-h-[300px] overflow-y-auto no-scrollbar">
              {units.map(unit => {
                const isSelected = selectedUnitId === unit.id;
                const statusStyles =
                  unit.status === 'occupied'
                    ? 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC] hover:brightness-95'
                    : unit.status === 'maintenance'
                    ? 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] hover:brightness-95'
                    : 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5] hover:brightness-95';
                const shortLabel = unit.unitNumber.replace('شقة ', 'ش ').replace('محل ', 'م ');

                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => setSelectedUnitId(isSelected ? null : unit.id)}
                    className={`rounded-xl border px-1.5 py-2.5 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${statusStyles} ${
                      isSelected ? 'ring-2 ring-[#2563EB] ring-offset-1 scale-[1.03]' : ''
                    }`}
                  >
                    <span className="text-[11px] font-extrabold leading-tight truncate w-full">{shortLabel}</span>
                    <span className="text-[9px] font-semibold opacity-80">
                      {unit.status === 'occupied' ? 'مؤجرة' : unit.status === 'maintenance' ? 'صيانة' : 'شاغرة'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Unit Details Strip */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 min-h-[60px] flex items-center justify-between gap-2 text-xs">
          {selectedUnit ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0 text-[#2563EB]">
                  {selectedUnit.status === 'occupied' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#166534]" />
                  ) : selectedUnit.status === 'maintenance' ? (
                    <Wrench className="w-4 h-4 text-[#92400E]" />
                  ) : (
                    <DoorOpen className="w-4 h-4 text-[#991B1B]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-[#0F172A] truncate">
                    {selectedUnit.unitNumber} · طابق {selectedUnit.floor === 0 ? 'أرضي' : selectedUnit.floor}
                  </div>
                  <div className="text-[11px] text-[#64748B] truncate">
                    {selectedUnit.residentName || 'لا يوجد ساكن مسجل'}
                  </div>
                </div>
              </div>
              <span className="font-extrabold text-[#0F172A] tabular-nums shrink-0">
                {formatCurrency(selectedUnit.monthlySubscription, currency)}
              </span>
            </>
          ) : (
            <div className="flex items-center gap-2 text-[#64748B]">
              <Home className="w-4 h-4 text-[#94A3B8] shrink-0" />
              <span>اضغط على أي شقة أو محل لعرض بيانات الساكن والاشتراك.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
