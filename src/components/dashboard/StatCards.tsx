import React from 'react';
import { BuildingFinancialSummary, Building } from '../../types';
import { formatCurrency } from '../../services/financialService';
import { 
  DollarSign, 
  CheckCircle2, 
  Clock, 
  TrendingDown, 
  Vault, 
  Home, 
  Users, 
  AlertCircle 
} from 'lucide-react';

interface StatCardsProps {
  financials: BuildingFinancialSummary;
  building: Building;
}

export const StatCards: React.FC<StatCardsProps> = ({ financials, building }) => {
  const currency = building.currency || '₪';

  const cards = [
    {
      id: 'required',
      title: 'إجمالي المطلوب',
      value: formatCurrency(financials.totalRequired, currency),
      sub: 'الاشتراكات المستحقة',
      icon: DollarSign,
      iconBg: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'paid',
      title: 'إجمالي المدفوع',
      value: formatCurrency(financials.totalPaid, currency),
      sub: `${Math.round((financials.totalPaid / (financials.totalRequired || 1)) * 100)}% نسبة التحصيل`,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-600',
      valueColor: 'text-emerald-700',
    },
    {
      id: 'outstanding',
      title: 'المتبقي (المتأخرات)',
      value: formatCurrency(financials.totalOutstanding, currency),
      sub: `${financials.overdueAccountsCount} وحدة متأخرة`,
      icon: Clock,
      iconBg: 'bg-rose-50 text-rose-600',
      valueColor: financials.totalOutstanding > 0 ? 'text-rose-700' : 'text-slate-900',
    },
    {
      id: 'netCash',
      title: 'صافي رصيد الصندوق',
      value: formatCurrency(financials.netCash, currency),
      sub: 'السيولة المتاحة فعلياً',
      icon: Vault,
      iconBg: 'bg-amber-50 text-amber-700',
      valueColor: 'text-slate-900',
    },
    {
      id: 'expenses',
      title: 'إجمالي المصاريف',
      value: formatCurrency(financials.totalExpenses, currency),
      sub: 'كهرباء، نظافة، وصيانة',
      icon: TrendingDown,
      iconBg: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'units',
      title: 'عدد الوحدات',
      value: `${financials.totalUnits} وحدة`,
      sub: `${building.apartmentCount} شقة · ${building.shopCount} محل`,
      icon: Home,
      iconBg: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'accounts',
      title: 'الحسابات النشطة',
      value: `${financials.totalAccounts} حساب`,
      sub: 'ملاك ومستأجرون',
      icon: Users,
      iconBg: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'overdueCount',
      title: 'وحدات بحاجة لمتابعة',
      value: `${financials.overdueAccountsCount} وحدة`,
      sub: 'ديون متراكمة',
      icon: AlertCircle,
      iconBg: financials.overdueAccountsCount > 0 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-700',
    },
  ];

  return (
    <>
      {/* Mobile: 4 clean KPIs + 1 compact summary line */}
      <div className="md:hidden space-y-2">
        <div className="grid grid-cols-2 gap-2">
          {cards.slice(0, 4).map(card => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className="bg-white rounded-xl p-2.5 border border-slate-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold text-slate-400 block truncate">
                    {card.title.replace('إجمالي ', '').replace(' (المتأخرات)', '')}
                  </span>
                  <div className={`text-sm font-black tracking-tight tabular-nums mt-0.5 ${card.valueColor || 'text-slate-900'}`}>
                    {card.value}
                  </div>
                </div>
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${card.iconBg}`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
            );
          })}
        </div>
        <div className="bg-white rounded-xl px-3 py-2 border border-slate-200 flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
          <span>مصاريف: <b className="text-slate-900">{formatCurrency(financials.totalExpenses, currency)}</b></span>
          <span>وحدات: <b className="text-slate-900">{financials.totalUnits}</b></span>
          <span>حسابات: <b className="text-slate-900">{financials.totalAccounts}</b></span>
          <span>متأخرة: <b className="text-rose-600">{financials.overdueAccountsCount}</b></span>
        </div>
      </div>

      {/* Desktop: Full 8-card grid */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(card => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1.5 mb-3">
                <span className="text-xs font-semibold text-slate-400 leading-tight truncate">
                  {card.title}
                </span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className={`text-xl font-black tracking-tight tabular-nums ${card.valueColor || 'text-slate-900'}`}>
                  {card.value}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {card.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};
