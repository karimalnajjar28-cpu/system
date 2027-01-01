import React from 'react';
import { BuildingFinancialSummary, Building, Unit, Expense } from '../../types';
import { formatCurrency } from '../../services/financialService';
import {
  Building2,
  TrendingUp,
  Wallet,
  Wrench,
  ArrowUpLeft,
} from 'lucide-react';

interface StatCardsProps {
  financials: BuildingFinancialSummary;
  building: Building;
  allBuildingsCount: number;
  allUnitsCount: number;
  units: Unit[];
  expenses: Expense[];
}

export const StatCards: React.FC<StatCardsProps> = ({
  financials,
  building,
  allBuildingsCount,
  allUnitsCount,
  units,
  expenses,
}) => {
  const currency = building.currency || '₪';
  const occupiedCount = units.filter(u => u.status === 'occupied').length;
  const occupancyPercent = units.length > 0 ? Math.round((occupiedCount / units.length) * 100) : 0;
  const collectionPercent = financials.totalRequired > 0
    ? Math.round((financials.totalPaid / financials.totalRequired) * 100)
    : 0;
  const maintenanceUnits = units.filter(u => u.status === 'maintenance').length;
  const maintenanceExpenses = expenses.filter(e => e.category === 'maintenance' || e.category === 'repairs').length;
  const activeMaintenanceCount = maintenanceUnits + maintenanceExpenses;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* KPI 1: إجمالي العمارات والوحدات */}
      <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between transition-all hover:border-[#CBD5E1] hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">إجمالي العمارات</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                {allBuildingsCount}
              </span>
              <span className="text-xs font-medium text-[#64748B]">
                عمارة · <span className="tabular-nums font-bold text-[#0F172A]">{allUnitsCount}</span> وحدة
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#64748B]">
          <span className="truncate">{building.name}</span>
          <span className="font-bold text-[#0F172A] tabular-nums shrink-0">{units.length} وحدة</span>
        </div>
      </div>

      {/* KPI 2: نسبة الإشغال مع شريط تقدم أخضر زمردي */}
      <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between transition-all hover:border-[#CBD5E1] hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">نسبة الإشغال</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                {occupancyPercent}%
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534]">
                {occupiedCount} من {units.length}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-4 space-y-1.5">
          <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0D9488] rounded-full transition-all duration-500"
              style={{ width: `${occupancyPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
            <span>شاغرة: {units.filter(u => u.status === 'vacant').length}</span>
            <span>صيانة: {maintenanceUnits}</span>
          </div>
        </div>
      </div>

      {/* KPI 3: التحصيل المالي هذا الشهر / الإجمالي */}
      <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between transition-all hover:border-[#CBD5E1] hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#64748B]">الإيرادات المحصلة</p>
            <div className="mt-2 flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                {formatCurrency(financials.totalPaid, currency)}
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] gap-2">
          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-bold bg-[#DCFCE7] text-[#166534] tabular-nums">
            <ArrowUpLeft className="w-3 h-3" />
            {collectionPercent}% تحصيل
          </span>
          <span className="text-[#64748B] tabular-nums truncate">
            الصافي: <b className="text-[#0F172A]">{formatCurrency(financials.netCash, currency)}</b>
          </span>
        </div>
      </div>

      {/* KPI 4: طلبات الصيانة النشطة والمتأخرات */}
      <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col justify-between transition-all hover:border-[#CBD5E1] hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.08)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">طلبات الصيانة والمتابعات</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                {activeMaintenanceCount}
              </span>
              <span className="text-xs font-medium text-[#64748B]">طلب وسند صيانة</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5" />
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px]">
          <span className="px-2 py-0.5 rounded-full font-bold bg-[#FEE2E2] text-[#991B1B] tabular-nums">
            {financials.overdueAccountsCount} متأخر بالدفع
          </span>
          <span className="text-[#64748B] tabular-nums">
            {formatCurrency(financials.totalOutstanding, currency)}
          </span>
        </div>
      </div>
    </div>
  );
};
