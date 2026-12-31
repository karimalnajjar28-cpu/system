import React, { useState } from 'react';
import { UserSession, Building } from '../../types';
import { storage } from '../../services/storageService';
import { calculateBuildingFinancials, formatCurrency } from '../../services/financialService';
import { StatCards } from './StatCards';
import { FinancialCharts } from './FinancialCharts';
import { BuildingManager } from '../buildings/BuildingManager';
import { UnitsManager } from '../units/UnitsManager';
import { ResidentsManager } from '../residents/ResidentsManager';
import { PaymentsManager } from '../payments/PaymentsManager';
import { ExpensesManager } from '../expenses/ExpensesManager';
import { StatementsManager } from '../statements/StatementsManager';
import { AuditLogManager } from '../transactions/AuditLogManager';
import { LocalAssistant } from '../assistant/LocalAssistant';
import { SettingsManager } from '../settings/SettingsManager';
import { ExcelImportModal } from '../import/ExcelImportModal';
import { ReceiptModal } from '../payments/ReceiptModal';
import { 
  LayoutDashboard, 
  Building2, 
  Home, 
  Users, 
  CreditCard, 
  TrendingDown, 
  Clock, 
  FileText, 
  History, 
  FileSpreadsheet, 
  Bot, 
  Settings as SettingsIcon, 
  LogOut, 
  Menu, 
  X, 
  ChevronDown, 
  Plus, 
  CheckCircle2, 
  Eye, 
  ChevronLeft,
  Sparkles,
  ShieldCheck,
  Calendar,
  Grid
} from 'lucide-react';
import { BrandMark } from '../brand/BrandMark';
import { subscriptionService } from '../../services/subscriptionService';
import { ENTITLEMENTS, Entitlements, PLAN_LABEL } from '../../data/plans';

interface AdminDashboardProps {
  session: UserSession;
  onLogout: () => void;
  onBackToLanding: () => void;
}

export type AdminTab = 
  | 'overview' 
  | 'buildings' 
  | 'units' 
  | 'residents' 
  | 'subscriptions' 
  | 'payments' 
  | 'overdue' 
  | 'expenses' 
  | 'reports' 
  | 'audit' 
  | 'import' 
  | 'assistant' 
  | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  session,
  onLogout,
  onBackToLanding,
}) => {
  const [activeTab, setActiveTabRaw] = useState<AdminTab>('overview');
  const [lockedTab, setLockedTab] = useState<AdminTab | null>(null);
  const ent = subscriptionService.entitlements();
  const planId = subscriptionService.planId();

  // الميزات المقفلة حسب الباقة
  const TAB_REQUIRES: Partial<Record<AdminTab, keyof Entitlements>> = {
    audit: 'auditLog',
    import: 'excelImport',
    assistant: 'assistant',
  };
  const LOCKED_LABEL: Partial<Record<AdminTab, string>> = {
    audit: 'سجل التدقيق والحركات',
    import: 'استيراد Excel',
    assistant: 'مساعد الصندوق الذكي',
  };
  const setActiveTab = (tab: AdminTab) => {
    const req = TAB_REQUIRES[tab];
    if (req && !ent[req]) {
      setLockedTab(tab);
      return;
    }
    setLockedTab(null);
    setActiveTabRaw(tab);
  };
  const openExcel = () => {
    if (!ent.excelImport) {
      setLockedTab('import');
      return;
    }
    setIsExcelModalOpen(true);
  };
  const renderTab = lockedTab ? '__locked__' : activeTab;
  const [activeBuildingId, setActiveBuildingId] = useState<string>(() => storage.getActiveBuildingId());
  const [autoOpenCreateBuilding, setAutoOpenCreateBuilding] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // For statements drill-down from accounts
  const [selectedStatementAccountId, setSelectedStatementAccountId] = useState<string | undefined>(undefined);

  const triggerRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const buildings = storage.getBuildings();
  const currentBuilding = buildings.find(b => b.id === activeBuildingId) || buildings[0];

  const handleSelectBuilding = (id: string) => {
    storage.setActiveBuildingId(id);
    setActiveBuildingId(id);
    triggerRefresh();
  };

  const handleQuickCreateBuilding = () => {
    setActiveTab('buildings');
    setAutoOpenCreateBuilding(true);
  };

  if (!currentBuilding) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 sm:p-8" dir="rtl">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2.5">
              <BrandMark size={36} />
              <div>
                <h1 className="font-black text-slate-900 text-base">صندوقي</h1>
                <p className="text-[11px] text-slate-500">مرحباً {session.name} — لننشئ عمارتك الأولى</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] px-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:text-rose-600 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>خروج</span>
            </button>
          </div>
          <BuildingManager
            buildings={buildings}
            activeBuildingId={activeBuildingId}
            onSelectBuilding={handleSelectBuilding}
            onRefresh={triggerRefresh}
            autoOpenCreate={autoOpenCreateBuilding}
            onConsumeAutoOpen={() => setAutoOpenCreateBuilding(false)}
          />
        </div>
      </div>
    );
  }

  // Data for active building
  const accounts = storage.getAccounts(currentBuilding.id);
  const units = storage.getUnits(currentBuilding.id);
  const payments = storage.getPayments(currentBuilding.id);
  const expenses = storage.getExpenses(currentBuilding.id);
  const logs = storage.getAuditLogs(currentBuilding.id);

  const financials = calculateBuildingFinancials(accounts, payments, expenses, units.length);
  const currency = currentBuilding.currency || '₪';

  // Recent items
  const lastPayment = payments[0];
  const lastExpense = expenses[0];
  const lastAccount = accounts[accounts.length - 1];
  const lastImportLog = logs.find(l => l.type === 'import');

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
    { id: 'buildings', label: 'المباني والمجمعات', icon: Building2 },
    { id: 'units', label: 'الوحدات والمحلات', icon: Home },
    { id: 'residents', label: 'السكان وأصحاب المحلات', icon: Users },
    { id: 'payments', label: 'سجل الدفعات', icon: CreditCard },
    { id: 'overdue', label: 'المتأخرات والديون', icon: Clock },
    { id: 'expenses', label: 'المصاريف وسندات الصرف', icon: TrendingDown },
    { id: 'reports', label: 'التقارير والكشوفات', icon: FileText },
    { id: 'audit', label: 'الحركات المالية (Audit)', icon: History },
    { id: 'import', label: 'استيراد Excel', icon: FileSpreadsheet },
    { id: 'assistant', label: 'مساعد الصندوق', icon: Bot },
    { id: 'settings', label: 'الإعدادات', icon: SettingsIcon },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row text-slate-800 font-sans selection:bg-amber-100 selection:text-amber-900">
      
      {/* 1. Mobile Top Compact Header (54px, dark surface, zero double chevron) */}
      <header className="md:hidden sticky top-0 z-40 bg-white border-b border-slate-200 px-3 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BrandMark size={30} />
          <div className="min-w-0">
            <span className="font-black text-slate-900 text-xs block leading-tight">صندوقي</span>
            <div className="relative inline-flex items-center max-w-[180px]">
              <span className="text-[11px] text-slate-400 font-medium truncate pl-4 pointer-events-none">
                {currentBuilding.name}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400 absolute left-0 pointer-events-none" />
              <select
                aria-label="المبنى النشط"
                value={currentBuilding.id}
                onChange={e => handleSelectBuilding(e.target.value)}
                className="appearance-none absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                {buildings.map(b => (
                  <option key={b.id} value={b.id} className="bg-stone-900 text-stone-100">
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('payments')}
          className="min-h-[38px] px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>دفعة</span>
        </button>
      </header>

      {/* 2. Desktop Clean Sidebar */}
      <aside className="hidden md:flex w-64 bg-white border-l border-slate-200/90 flex-col justify-between shrink-0 h-screen sticky top-0">
        <div className="flex flex-col h-full overflow-hidden">
          
          {/* Logo & Header */}
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div 
              onClick={() => setActiveTab('overview')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <BrandMark size={38} />
              <div>
                <span className="font-black text-slate-900 text-base tracking-tight leading-tight block">صندوقي</span>
                <span className="text-[10px] text-slate-400 font-medium">لوحة إدارة الصندوق · الباقة {PLAN_LABEL[planId]}</span>
              </div>
            </div>
          </div>

          {/* Active Building Selector */}
          <div className="p-3 mx-3 my-2 bg-slate-50 rounded-xl border border-slate-200/70 space-y-2">
            <label className="block text-[10px] font-semibold text-slate-500">المبنى النشط:</label>
            <select
              value={currentBuilding.id}
              onChange={e => handleSelectBuilding(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:outline-none focus:border-amber-500 shadow-2xs"
            >
              {buildings.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleQuickCreateBuilding}
              className="w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 border border-amber-500/30 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إنشاء عمارة جديدة</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1 overflow-y-auto flex-1 no-scrollbar">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === 'import') {
                      openExcel();
                    } else {
                      setActiveTab(item.id);
                      if (item.id !== 'reports') {
                        setSelectedStatementAccountId(undefined);
                      }
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all text-right cursor-pointer ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-bold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-slate-950' : 'text-slate-500'}`} />
                  <span className="flex-1">{item.label}</span>
                  {item.id === 'overdue' && financials.overdueAccountsCount > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-mono">
                      {financials.overdueAccountsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Footer User Info */}
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-900 block truncate max-w-[140px]">{session.name}</span>
                <span className="text-[10px] text-slate-400">مدير النظام</span>
              </div>
              <button
                onClick={onLogout}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                title="تسجيل الخروج"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
            <button
              onClick={onBackToLanding}
              className="w-full text-center text-[11px] text-slate-400 hover:text-slate-700 transition-colors pt-1 block cursor-pointer"
            >
              ← العودة للموقع التعريفي
            </button>
          </div>

        </div>
      </aside>

      {/* 3. Main Content Area */}
      <main className="flex-1 overflow-y-auto p-2.5 sm:p-6 lg:p-8 space-y-2.5 sm:space-y-6 pb-16 md:pb-8">
        {lockedTab && (
          <div className="max-w-xl mx-auto mt-8 bg-white border border-amber-200 rounded-2xl p-6 text-center space-y-3 shadow-xs">
            <div className="text-lg font-black text-slate-900">هذه الميزة غير متاحة في باقتك الحالية</div>
            <p className="text-sm text-slate-600 leading-relaxed">
              باقتك الحالية: <span className="font-bold">{PLAN_LABEL[planId]}</span>.
              ترقَّ إلى الباقة المتقدمة أو باقة الشركات لتفعيل: <span className="font-bold">{LOCKED_LABEL[lockedTab]}</span>.
            </p>
            <button
              onClick={onBackToLanding}
              className="min-h-[44px] px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-sm"
            >
              عرض الباقات والترقية
            </button>
          </div>
        )}
        
        {/* Desktop Context Bar */}
        <div className="hidden md:flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900">{currentBuilding.name}</h1>
                <span className="text-xs bg-slate-100 text-slate-600 font-mono px-2 py-0.5 rounded">
                  {units.length} وحدة ({currentBuilding.apartmentCount} شقة، {currentBuilding.shopCount} محل)
                </span>
              </div>
              <p className="text-xs text-slate-400">{currentBuilding.address}</p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => openExcel()}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>استيراد Excel</span>
            </button>

            <button
              onClick={() => setActiveTab('payments')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل دفعة</span>
            </button>

            <button
              onClick={() => setActiveTab('expenses')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل مصروف</span>
            </button>
          </div>
        </div>

        {/* Mobile Quick Action Row (overview only, equal 3 cols, zero overflow) */}
        {renderTab === 'overview' && (
          <div className="md:hidden grid grid-cols-3 gap-2">
            <button
              onClick={() => setActiveTab('expenses')}
              className="min-h-[42px] px-2 py-1.5 bg-white border border-slate-200 text-slate-900 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>مصروف</span>
            </button>
            <button
              onClick={() => openExcel()}
              className="min-h-[42px] px-2 py-1.5 bg-white border border-slate-200 text-slate-900 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Excel</span>
            </button>
            <button
              onClick={handleQuickCreateBuilding}
              className="min-h-[42px] px-2 py-1.5 bg-white border border-slate-200 text-amber-700 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>عمارة جديدة</span>
            </button>
          </div>
        )}

        {/* Tab 1: Overview Dashboard */}
        {renderTab === 'overview' && (
          <div className="space-y-2.5 sm:space-y-6 animate-in fade-in duration-150">
            {/* KPI Summary */}
            <StatCards financials={financials} building={currentBuilding} />

            {/* Financial Charts */}
            <FinancialCharts
              financials={financials}
              payments={payments}
              expenses={expenses}
              building={currentBuilding}
            />

            {/* Mobile: One sleek recent activity list card */}
            <div className="md:hidden bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
              <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block">آخر دفعة</span>
                  <span className="font-bold text-slate-900 truncate block">
                    {lastPayment ? lastPayment.residentName : 'لا توجد دفعات'}
                  </span>
                </div>
                {lastPayment && (
                  <span className="font-black text-emerald-700 tabular-nums shrink-0">
                    {formatCurrency(lastPayment.amount, currency)}
                  </span>
                )}
              </div>
              <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block">
                    آخر مصروف{lastExpense ? ` · ${({ electricity: 'كهرباء', water: 'مياه', cleaning: 'نظافة', elevator: 'مصعد', maintenance: 'صيانة', security: 'حراسة', other: 'أخرى' } as Record<string, string>)[lastExpense.category] || lastExpense.category}` : ''}
                  </span>
                  <span className="font-bold text-slate-900 truncate block">
                    {lastExpense ? lastExpense.description : 'لا توجد مصاريف'}
                  </span>
                </div>
                {lastExpense && (
                  <span className="font-black text-rose-600 tabular-nums shrink-0">
                    {formatCurrency(lastExpense.amount, currency)}
                  </span>
                )}
              </div>
              {lastAccount && (
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 block">آخر حساب</span>
                    <span className="font-bold text-slate-900 truncate block">{lastAccount.name}</span>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400 shrink-0">{lastAccount.unitNumber}</span>
                </div>
              )}
            </div>

            {/* Desktop: 4-card Recent Activity Grid */}
            <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Last Payment */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-400 block mb-1">آخر دفعة</span>
                  {lastPayment ? (
                    <div>
                      <div className="text-sm font-bold text-slate-900 truncate">{lastPayment.residentName}</div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">{lastPayment.unitNumber} · {lastPayment.month}</div>
                      <div className="text-base font-black text-emerald-700 mt-1 tabular-nums">
                        {formatCurrency(lastPayment.amount, currency)}
                      </div>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400">لا توجد دفعات</span>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-400 mt-2 font-mono">
                  {lastPayment ? lastPayment.paymentDate : '—'}
                </div>
              </div>

              {/* Last Expense */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-400 block mb-1">آخر مصروف</span>
                  {lastExpense ? (
                    <div>
                      <div className="text-sm font-bold text-slate-900 truncate">{lastExpense.description}</div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {({ electricity: 'كهرباء', water: 'مياه', cleaning: 'نظافة', elevator: 'مصعد', maintenance: 'صيانة', security: 'حراسة', other: 'أخرى' } as Record<string, string>)[lastExpense.category] || lastExpense.category}
                      </div>
                      <div className="text-base font-black text-rose-600 mt-1 tabular-nums">
                        {formatCurrency(lastExpense.amount, currency)}
                      </div>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400">لا توجد مصاريف</span>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-400 mt-2 font-mono">
                  {lastExpense ? lastExpense.date : '—'}
                </div>
              </div>

              {/* Last Account */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-400 block mb-1">آخر حساب</span>
                  {lastAccount ? (
                    <div>
                      <div className="text-sm font-bold text-slate-900 truncate">{lastAccount.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">{lastAccount.unitNumber}</div>
                      <div className="text-xs font-bold text-slate-700 mt-1 tabular-nums">
                        {formatCurrency(lastAccount.monthlySubscription, currency)}/ش
                      </div>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400">لا توجد حسابات</span>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-400 mt-2 font-mono">
                  {lastAccount ? lastAccount.joinedDate : '—'}
                </div>
              </div>

              {/* Last Import */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-400 block mb-1">استيراد Excel</span>
                  {lastImportLog ? (
                    <div className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {lastImportLog.description}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400">لم يُستورد مؤخراً</span>
                  )}
                </div>
                <button
                  onClick={() => openExcel()}
                  className="pt-2 border-t border-slate-100 text-[11px] text-amber-700 font-bold hover:underline mt-2 block text-right cursor-pointer"
                >
                  استيراد الآن ←
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Buildings */}
        {renderTab === 'buildings' && (
          <BuildingManager
            buildings={buildings}
            activeBuildingId={currentBuilding.id}
            onSelectBuilding={handleSelectBuilding}
            onRefresh={triggerRefresh}
            onNavigateTab={tab => setActiveTab(tab)}
            autoOpenCreate={autoOpenCreateBuilding}
            onConsumeAutoOpen={() => setAutoOpenCreateBuilding(false)}
          />
        )}

        {/* Tab 3: Units */}
        {renderTab === 'units' && (
          <UnitsManager
            building={currentBuilding}
            onRefresh={triggerRefresh}
          />
        )}

        {/* Tab 4: Residents & Shops */}
        {renderTab === 'residents' && (
          <ResidentsManager
            building={currentBuilding}
            onRefresh={triggerRefresh}
            onSelectAccountStatements={(accId) => {
              setSelectedStatementAccountId(accId);
              setActiveTab('reports');
            }}
          />
        )}

        {/* Tab 5: Payments */}
        {renderTab === 'payments' && (
          <PaymentsManager
            building={currentBuilding}
            onRefresh={triggerRefresh}
            onOpenExcelImport={() => openExcel()}
          />
        )}

        {/* Tab 6: Overdue Balances */}
        {renderTab === 'overdue' && (
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-5 h-5 text-rose-600" />
                <h2 className="text-lg font-bold text-slate-900">المتأخرات والديون المستحقة</h2>
              </div>
              <p className="text-xs text-slate-500">
                متابعة الحسابات التي لم تسدد كامل الاشتراكات في <span className="font-semibold text-slate-700">{currentBuilding.name}</span>.
              </p>
            </div>
            <ResidentsManager
              building={currentBuilding}
              onRefresh={triggerRefresh}
              onSelectAccountStatements={(accId) => {
                setSelectedStatementAccountId(accId);
                setActiveTab('reports');
              }}
            />
          </div>
        )}

        {/* Tab 7: Expenses */}
        {renderTab === 'expenses' && (
          <ExpensesManager
            building={currentBuilding}
            onRefresh={triggerRefresh}
          />
        )}

        {/* Tab 8: Reports & Statements */}
        {renderTab === 'reports' && (
          <StatementsManager
            building={currentBuilding}
            initialAccountId={selectedStatementAccountId}
          />
        )}

        {/* Tab 9: Audit Log */}
        {renderTab === 'audit' && (
          <AuditLogManager building={currentBuilding} />
        )}

        {/* Tab 10: Local Assistant */}
        {renderTab === 'assistant' && (
          <LocalAssistant
            building={currentBuilding}
            accounts={accounts}
            payments={payments}
            expenses={expenses}
            totalUnits={units.length}
          />
        )}

        {/* Tab 11: Settings */}
        {renderTab === 'settings' && (
          <SettingsManager
            building={currentBuilding}
            onRefresh={triggerRefresh}
          />
        )}
      </main>

      {/* 4. Mobile Bottom Navigation Bar (dark surface, thumb-friendly) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-40 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-[52px]">
          {[
            { id: 'overview' as const, label: 'الرئيسية', icon: LayoutDashboard, active: activeTab === 'overview' },
            { id: 'units' as const, label: 'الوحدات', icon: Home, active: activeTab === 'units' },
            { id: 'payments' as const, label: 'الدفعات', icon: CreditCard, active: activeTab === 'payments' },
            { id: 'expenses' as const, label: 'المصاريف', icon: TrendingDown, active: activeTab === 'expenses' },
          ].map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center text-[10px] font-bold transition-colors cursor-pointer ${
                  item.active ? 'text-amber-700' : 'text-slate-400 hover:text-slate-900'
                }`}
              >
                {item.active && <span className="absolute top-0 inset-x-4 h-0.5 bg-amber-500 rounded-b" />}
                <Icon className="w-[19px] h-[19px] mb-0.5" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            onClick={() => setIsMoreMenuOpen(true)}
            className={`relative flex flex-col items-center justify-center text-[10px] font-bold transition-colors cursor-pointer ${
              ['buildings', 'residents', 'overdue', 'reports', 'audit', 'assistant', 'settings'].includes(activeTab)
                ? 'text-amber-700'
                : 'text-slate-400 hover:text-slate-900'
            }`}
          >
            {['buildings', 'residents', 'overdue', 'reports', 'audit', 'assistant', 'settings'].includes(activeTab) && (
              <span className="absolute top-0 inset-x-4 h-0.5 bg-amber-500 rounded-b" />
            )}
            <Grid className="w-[19px] h-[19px] mb-0.5" />
            <span>المزيد</span>
          </button>
        </div>
      </nav>

      {/* 5. Mobile "More" Bottom Sheet */}
      {isMoreMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setIsMoreMenuOpen(false)}
        >
          <div
            className="bg-white rounded-t-2xl border-t border-slate-200 max-h-[82vh] overflow-y-auto px-4 pt-2 pb-5 pb-safe space-y-3 animate-in slide-in-from-bottom duration-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-1" />
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="font-black text-slate-900 text-sm">القائمة الكاملة</span>
              <button
                onClick={() => setIsMoreMenuOpen(false)}
                aria-label="إغلاق القائمة"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              {[
                { label: 'المباني والمجمعات', icon: Building2, iconColor: 'text-amber-700', onClick: () => setActiveTab('buildings') },
                { label: 'السكان والمحلات', icon: Users, iconColor: 'text-slate-400', onClick: () => setActiveTab('residents') },
                { label: 'المتأخرات والديون', icon: Clock, iconColor: 'text-rose-600', onClick: () => setActiveTab('overdue') },
                { label: 'التقارير والكشوفات', icon: FileText, iconColor: 'text-slate-400', onClick: () => setActiveTab('reports') },
                { label: 'استيراد Excel', icon: FileSpreadsheet, iconColor: 'text-emerald-700', onClick: () => openExcel() },
                { label: 'سجل الحركات', icon: History, iconColor: 'text-slate-400', onClick: () => setActiveTab('audit') },
                { label: 'مساعد الصندوق', icon: Bot, iconColor: 'text-amber-700', onClick: () => setActiveTab('assistant') },
                { label: 'إعدادات المبنى', icon: SettingsIcon, iconColor: 'text-slate-400', onClick: () => setActiveTab('settings') },
              ].map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={() => { item.onClick(); setIsMoreMenuOpen(false); }}
                    className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 flex items-center gap-2 text-right hover:border-amber-500 cursor-pointer"
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${item.iconColor}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
              <button
                onClick={onBackToLanding}
                className="min-h-[42px] text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                ← الموقع التعريفي
              </button>
              <button
                onClick={onLogout}
                className="min-h-[42px] text-rose-600 font-bold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Import Modal */}
      {isExcelModalOpen && (
        <ExcelImportModal
          building={currentBuilding}
          isOpen={isExcelModalOpen}
          onClose={() => setIsExcelModalOpen(false)}
          onImportSuccess={triggerRefresh}
        />
      )}
    </div>
  );
};
