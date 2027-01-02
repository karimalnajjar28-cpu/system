import React, { useState } from 'react';
import { UserSession, Payment } from '../../types';
import { storage } from '../../services/storageService';
import { calculateBuildingFinancials } from '../../services/financialService';
import { StatCards } from './StatCards';
import { FinancialCharts } from './FinancialCharts';
import { TenantsLedgerTable } from './TenantsLedgerTable';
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
import { WhatsAppRemindersPanel } from '../reminders/WhatsAppRemindersPanel';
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
  X,
  ChevronDown,
  Plus,
  Search,
  Bell,
  Grid,
  Wrench,
  Lock,
  MessageCircle,
} from 'lucide-react';
import { BrandMark } from '../brand/BrandMark';
import { subscriptionService } from '../../services/subscriptionService';
import { Entitlements, PLAN_LABEL, PlanId } from '../../data/plans';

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
  | 'reminders'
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
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const ent = subscriptionService.entitlements();
  const planId = subscriptionService.planId();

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
  const LOCKED_PLAN_NAME: Partial<Record<AdminTab, string>> = {
    audit: 'الباقة المتقدمة أو باقة الشركات',
    import: 'الباقة المتقدمة أو باقة الشركات',
    assistant: 'باقة الشركات',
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
  const [, setRefreshKey] = useState(0);
  const [selectedStatementAccountId, setSelectedStatementAccountId] = useState<string | undefined>(undefined);
  const [overdueSubTab, setOverdueSubTab] = useState<'reminders' | 'list'>('reminders');

  const triggerRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleSwitchPlan = (nextPlan: PlanId) => {
    subscriptionService.activate(nextPlan, 'yearly', `TRIAL-${nextPlan.toUpperCase()}`);
    setLockedTab(null);
    triggerRefresh();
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
      <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-8" dir="rtl">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex items-center gap-2.5">
              <BrandMark size={36} />
              <div>
                <h1 className="font-extrabold text-[#0F172A] text-base">صندوقي</h1>
                <p className="text-[11px] text-[#64748B]">مرحباً {session.name} — لننشئ عمارتك الأولى</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] px-3 border border-[#E2E8F0] rounded-xl text-xs font-bold text-[#475569] hover:text-[#DC2626] flex items-center gap-1.5 cursor-pointer"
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

  // Data across all buildings for top KPI
  const allUnitsCount = buildings.reduce((sum, b) => sum + storage.getUnits(b.id).length, 0);

  // Data for active building
  const accounts = storage.getAccounts(currentBuilding.id);
  const units = storage.getUnits(currentBuilding.id);
  const payments = storage.getPayments(currentBuilding.id);
  const expenses = storage.getExpenses(currentBuilding.id);

  const financials = calculateBuildingFinancials(accounts, payments, expenses, units.length);
  const maintenanceUnitsCount = units.filter(u => u.status === 'maintenance').length;
  const hasAlerts = financials.overdueAccountsCount > 0 || maintenanceUnitsCount > 0;
  const adminInitials = (session.name || 'م').trim().split(' ').slice(0, 2).map(w => w[0]).join('');

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'لوحة التحكم', icon: LayoutDashboard },
    { id: 'buildings', label: 'العمارات والمباني', icon: Building2 },
    { id: 'units', label: 'الشقق والوحدات', icon: Home },
    { id: 'residents', label: 'المستأجرون والعقود', icon: Users },
    { id: 'payments', label: 'التحصيل المالي', icon: CreditCard },
    { id: 'expenses', label: 'الصيانة والمصاريف', icon: Wrench },
    { id: 'overdue', label: 'المتأخرات والديون', icon: Clock },
    { id: 'reminders', label: 'التذكير بواتساب', icon: MessageCircle },
    { id: 'reports', label: 'التقارير والكشوفات', icon: FileText },
    { id: 'audit', label: 'الحركات المالية', icon: History },
    { id: 'import', label: 'استيراد Excel', icon: FileSpreadsheet },
    { id: 'assistant', label: 'مساعد الصندوق', icon: Bot },
    { id: 'settings', label: 'الإعدادات', icon: SettingsIcon },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row text-[#0F172A] font-sans selection:bg-blue-100 selection:text-blue-900">
      {/* 1. Mobile Top Header (crisp white) */}
      <header className="md:hidden sticky top-0 z-40 bg-white border-b border-[#E2E8F0] px-3 h-14 flex items-center justify-between gap-2 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-2 min-w-0">
          <BrandMark size={30} />
          <div className="min-w-0">
            <span className="font-extrabold text-[#0F172A] text-xs block leading-tight">صندوقي</span>
            <div className="relative inline-flex items-center max-w-[180px]">
              <span className="text-[11px] text-[#64748B] font-medium truncate pl-4 pointer-events-none">
                {currentBuilding.name}
              </span>
              <ChevronDown className="w-3 h-3 text-[#64748B] absolute left-0 pointer-events-none" />
              <select
                aria-label="المبنى النشط"
                value={currentBuilding.id}
                onChange={e => handleSelectBuilding(e.target.value)}
                className="appearance-none absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                {buildings.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('residents')}
          className="min-h-[38px] px-3 py-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>مستأجر</span>
        </button>
      </header>

      {/* 2. Desktop Clean White Right Sidebar */}
      <aside className="hidden md:flex w-64 bg-white border-l border-[#E2E8F0] flex-col justify-between shrink-0 h-screen sticky top-0">
        <div className="flex flex-col h-full overflow-hidden">
          {/* Logo */}
          <div className="p-5 border-b border-[#F1F5F9]">
            <div
              onClick={() => setActiveTab('overview')}
              className="flex items-center gap-3 cursor-pointer"
            >
              <BrandMark size={38} />
              <div>
                <span className="font-extrabold text-[#0F172A] text-base tracking-tight leading-tight block">
                  صندوقي
                </span>
                <span className="text-[11px] text-[#64748B] font-medium">
                  إدارة العمارات · {PLAN_LABEL[planId]}
                </span>
              </div>
            </div>
          </div>

          {/* Active Building Selector */}
          <div className="p-3 mx-3 my-3 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] space-y-2">
            <label className="block text-[11px] font-semibold text-[#64748B]">المبنى النشط:</label>
            <div className="relative">
              <select
                value={currentBuilding.id}
                onChange={e => handleSelectBuilding(e.target.value)}
                className="w-full appearance-none bg-white border border-[#E2E8F0] rounded-xl pr-3 pl-8 py-2 text-xs text-[#0F172A] font-bold focus:outline-none focus:border-[#2563EB] cursor-pointer"
              >
                {buildings.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <button
              type="button"
              onClick={handleQuickCreateBuilding}
              className="w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] rounded-xl text-[11px] font-bold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة عمارة جديدة</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 pb-2 space-y-0.5 overflow-y-auto flex-1 no-scrollbar">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const req = TAB_REQUIRES[item.id];
              const isLocked = Boolean(
                (req && !ent[req]) || (item.id === 'reminders' && !ent.autoWhatsAppReminders)
              );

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
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-bold transition-all text-right cursor-pointer ${
                    isActive
                      ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-6px_rgba(37,99,235,0.55)]'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#64748B]'}`} />
                  <span className="flex-1 truncate">{item.label}</span>
                  {isLocked && (
                    <Lock className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white/80' : 'text-[#94A3B8]'}`} />
                  )}
                  {item.id === 'overdue' && financials.overdueAccountsCount > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums ${
                        isActive ? 'bg-white/25 text-white' : 'bg-[#FEE2E2] text-[#991B1B]'
                      }`}
                    >
                      {financials.overdueAccountsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Footer Plan Switcher & User Info */}
          <div className="p-3.5 border-t border-[#F1F5F9] bg-[#F8FAFC] space-y-2.5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#64748B]">
                <span>تجربة الباقة</span>
                <span className="text-[#2563EB]">{PLAN_LABEL[planId]}</span>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-xl border border-[#E2E8F0]">
                {(['basic', 'pro', 'business'] as const).map(tier => {
                  const active = planId === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => handleSwitchPlan(tier)}
                      className={`py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      {PLAN_LABEL[tier]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E2E8F0]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#2563EB] font-extrabold text-[11px] flex items-center justify-center shrink-0">
                  {adminInitials}
                </div>
                <div className="min-w-0">
                  <span className="font-bold text-[#0F172A] block truncate max-w-[125px]">{session.name}</span>
                  <span className="text-[10px] text-[#64748B]">مدير النظام</span>
                </div>
              </div>
              <button
                onClick={onLogout}
                className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
                title="تسجيل الخروج"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
            <button
              onClick={onBackToLanding}
              className="w-full text-center text-[11px] text-[#64748B] hover:text-[#2563EB] transition-colors pt-0.5 block cursor-pointer font-semibold"
            >
              ← العودة للموقع التعريفي
            </button>
          </div>
        </div>
      </aside>

      {/* 3. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Top Header Bar */}
        <header className="hidden md:flex sticky top-0 z-30 h-[72px] bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-6 lg:px-8 items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value);
                if (activeTab !== 'overview') setActiveTab('overview');
              }}
              placeholder="ابحث برقم الشقة أو اسم المستأجر..."
              className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pr-10 pl-4 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#2563EB] transition-colors"
            />
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotif(v => !v)}
                aria-label="التنبيهات"
                className="relative w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#475569] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {hasAlerts && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#EF4444] ring-2 ring-white" />
                )}
              </button>

              {showNotif && (
                <div className="absolute left-0 top-12 w-72 bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] p-4 z-50 space-y-3 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-[#F1F5F9]">
                    <span className="font-bold text-[#0F172A]">التنبيهات</span>
                    <button
                      type="button"
                      onClick={() => setShowNotif(false)}
                      className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {financials.overdueAccountsCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotif(false);
                        setActiveTab('overdue');
                      }}
                      className="w-full p-2.5 rounded-xl bg-[#FEE2E2]/60 text-[#991B1B] text-right hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                    >
                      <div className="font-bold">{financials.overdueAccountsCount} وحدات متأخرة عن السداد</div>
                      <div className="text-[11px] opacity-80 mt-0.5">اضغط لمتابعة الحسابات</div>
                    </button>
                  ) : null}
                  {maintenanceUnitsCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowNotif(false);
                        setActiveTab('units');
                      }}
                      className="w-full p-2.5 rounded-xl bg-[#FEF3C7]/70 text-[#92400E] text-right hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                    >
                      <div className="font-bold">{maintenanceUnitsCount} وحدات قيد الصيانة</div>
                      <div className="text-[11px] opacity-80 mt-0.5">اضغط لعرض حالة الوحدات</div>
                    </button>
                  ) : null}
                  {!hasAlerts && (
                    <p className="text-[#64748B] text-center py-3">لا توجد تنبيهات جديدة حالياً.</p>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => openExcel()}
              className="hidden xl:inline-flex items-center gap-1.5 h-10 px-3.5 border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#334155] rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#0D9488]" />
              <span>استيراد Excel</span>
            </button>

            <button
              onClick={() => setActiveTab('residents')}
              className="inline-flex items-center gap-1.5 h-10 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl text-xs font-bold transition-all shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مستأجر</span>
            </button>

            {/* User Avatar */}
            <div className="w-9 h-9 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] font-extrabold text-xs flex items-center justify-center shrink-0" title={session.name}>
              {adminInitials}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 pb-20 md:pb-8">
          {lockedTab && (
            <div className="max-w-xl mx-auto mt-8 bg-white border border-[#BFDBFE] rounded-2xl p-6 text-center space-y-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <div className="text-lg font-extrabold text-[#0F172A]">هذه الميزة غير متاحة في باقتك الحالية</div>
              <p className="text-sm text-[#475569] leading-relaxed">
                باقتك الحالية: <span className="font-bold text-[#0F172A]">{PLAN_LABEL[planId]}</span>.
                ترقَّ إلى <span className="font-bold text-[#0F172A]">{LOCKED_PLAN_NAME[lockedTab] || 'باقة أعلى'}</span> لتفعيل: <span className="font-bold text-[#2563EB]">{LOCKED_LABEL[lockedTab]}</span>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSwitchPlan(lockedTab === 'assistant' ? 'business' : 'pro')}
                  className="min-h-[44px] px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold rounded-xl text-sm cursor-pointer"
                >
                  جرّب {lockedTab === 'assistant' ? 'باقة الشركات' : 'الباقة المتقدمة'} الآن
                </button>
                <button
                  type="button"
                  onClick={onBackToLanding}
                  className="min-h-[44px] px-5 py-2.5 bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] font-bold rounded-xl text-sm cursor-pointer"
                >
                  عرض الباقات والترقية
                </button>
              </div>
            </div>
          )}

          {/* Mobile Quick Action Row */}
          {renderTab === 'overview' && (
            <div className="md:hidden grid grid-cols-3 gap-2">
              <button
                onClick={() => setActiveTab('payments')}
                className="min-h-[40px] px-2 py-1.5 bg-white border border-[#E2E8F0] text-[#2563EB] font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>دفعة</span>
              </button>
              <button
                onClick={() => setActiveTab('expenses')}
                className="min-h-[40px] px-2 py-1.5 bg-white border border-[#E2E8F0] text-[#0F172A] font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                <Wrench className="w-3.5 h-3.5 text-[#92400E] shrink-0" />
                <span>صيانة</span>
              </button>
              <button
                onClick={handleQuickCreateBuilding}
                className="min-h-[40px] px-2 py-1.5 bg-white border border-[#E2E8F0] text-[#0D9488] font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>عمارة</span>
              </button>
            </div>
          )}

          {/* Tab 1: Dribbble SaaS Overview Dashboard */}
          {renderTab === 'overview' && (
            <div className="space-y-5 sm:space-y-6 anim-fade-in">
              {/* Greeting Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
                    مرحباً، {session.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
                    ملخص الأداء المالي وحالة الوحدات في <span className="font-semibold text-[#0F172A]">{currentBuilding.name}</span>
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('payments')}
                    className="h-9 px-3.5 bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    تسجيل دفعة
                  </button>
                  <button
                    onClick={() => setActiveTab('expenses')}
                    className="h-9 px-3.5 bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إضافة مصروف / صيانة
                  </button>
                </div>
              </div>

              {/* 4 KPI Summary Cards */}
              <StatCards
                financials={financials}
                building={currentBuilding}
                allBuildingsCount={buildings.length}
                allUnitsCount={allUnitsCount}
                units={units}
                expenses={expenses}
              />

              {/* Middle Section: 65% Chart + 35% Building Unit Status Grid */}
              <FinancialCharts
                financials={financials}
                payments={payments}
                expenses={expenses}
                building={currentBuilding}
                buildings={buildings}
                onSelectBuilding={handleSelectBuilding}
              />

              {/* Bottom Section: Full-width Searchable Tenants & Payments Table */}
              <TenantsLedgerTable
                building={currentBuilding}
                accounts={accounts}
                payments={payments}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onRecordPayment={() => setActiveTab('payments')}
                onViewStatement={(accId) => {
                  setSelectedStatementAccountId(accId);
                  setActiveTab('reports');
                }}
                onViewReceipt={(p) => setSelectedReceipt(p)}
              />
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
              <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className="w-5 h-5 text-[#DC2626]" />
                    <h2 className="text-lg font-bold text-[#0F172A]">المتأخرات والديون المستحقة</h2>
                  </div>
                  <p className="text-xs text-[#64748B]">
                    متابعة الحسابات التي لم تسدد كامل الاشتراكات في <span className="font-semibold text-[#0F172A]">{currentBuilding.name}</span>.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-xl border border-[#E2E8F0] self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setOverdueSubTab('reminders')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      overdueSubTab === 'reminders' ? 'bg-white text-[#2563EB] shadow-xs' : 'text-[#64748B]'
                    }`}
                  >
                    التذكير التلقائي عبر واتساب
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverdueSubTab('list')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      overdueSubTab === 'list' ? 'bg-white text-[#2563EB] shadow-xs' : 'text-[#64748B]'
                    }`}
                  >
                    كشف المتأخرين
                  </button>
                </div>
              </div>

              {overdueSubTab === 'reminders' ? (
                <WhatsAppRemindersPanel
                  building={currentBuilding}
                  accounts={accounts}
                  payments={payments}
                  enabledForPlan={ent.autoWhatsAppReminders}
                  onSwitchToPlan={handleSwitchPlan}
                />
              ) : (
                <ResidentsManager
                  building={currentBuilding}
                  onRefresh={triggerRefresh}
                  onSelectAccountStatements={(accId) => {
                    setSelectedStatementAccountId(accId);
                    setActiveTab('reports');
                  }}
                />
              )}
            </div>
          )}

          {/* Tab 6.5: Dedicated Automated WhatsApp Reminders */}
          {renderTab === 'reminders' && (
            <WhatsAppRemindersPanel
              building={currentBuilding}
              accounts={accounts}
              payments={payments}
              enabledForPlan={ent.autoWhatsAppReminders}
              onSwitchToPlan={handleSwitchPlan}
            />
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
      </div>

      {/* 4. Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[#E2E8F0] z-40 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-[56px]">
          {[
            { id: 'overview' as const, label: 'الرئيسية', icon: LayoutDashboard, active: activeTab === 'overview' },
            { id: 'units' as const, label: 'الوحدات', icon: Home, active: activeTab === 'units' },
            { id: 'payments' as const, label: 'التحصيل', icon: CreditCard, active: activeTab === 'payments' },
            { id: 'expenses' as const, label: 'الصيانة', icon: TrendingDown, active: activeTab === 'expenses' },
          ].map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center text-[10px] font-bold transition-colors cursor-pointer ${
                  item.active ? 'text-[#2563EB]' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {item.active && <span className="absolute top-0 inset-x-4 h-0.5 bg-[#2563EB] rounded-b" />}
                <Icon className="w-[19px] h-[19px] mb-0.5" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            onClick={() => setIsMoreMenuOpen(true)}
            className={`relative flex flex-col items-center justify-center text-[10px] font-bold transition-colors cursor-pointer ${
              ['buildings', 'residents', 'overdue', 'reminders', 'reports', 'audit', 'assistant', 'settings'].includes(activeTab)
                ? 'text-[#2563EB]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            {['buildings', 'residents', 'overdue', 'reminders', 'reports', 'audit', 'assistant', 'settings'].includes(activeTab) && (
              <span className="absolute top-0 inset-x-4 h-0.5 bg-[#2563EB] rounded-b" />
            )}
            <Grid className="w-[19px] h-[19px] mb-0.5" />
            <span>المزيد</span>
          </button>
        </div>
      </nav>

      {/* 5. Mobile "More" Bottom Sheet */}
      {isMoreMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setIsMoreMenuOpen(false)}
        >
          <div
            className="bg-white rounded-t-2xl border-t border-[#E2E8F0] max-h-[82vh] overflow-y-auto px-4 pt-2 pb-5 pb-safe space-y-3"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#CBD5E1] rounded-full mx-auto mb-1" />
            <div className="flex items-center justify-between pb-2 border-b border-[#F1F5F9]">
              <span className="font-extrabold text-[#0F172A] text-sm">القائمة الكاملة</span>
              <button
                onClick={() => setIsMoreMenuOpen(false)}
                aria-label="إغلاق القائمة"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5 bg-[#F8FAFC] p-2.5 rounded-xl border border-[#E2E8F0]">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#64748B]">
                <span>تجربة الباقة</span>
                <span className="text-[#2563EB]">{PLAN_LABEL[planId]}</span>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-xl border border-[#E2E8F0]">
                {(['basic', 'pro', 'business'] as const).map(tier => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => handleSwitchPlan(tier)}
                    className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      planId === tier ? 'bg-[#2563EB] text-white' : 'text-[#64748B]'
                    }`}
                  >
                    {PLAN_LABEL[tier]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              {[
                { label: 'العمارات والمباني', icon: Building2, iconColor: 'text-[#2563EB]', onClick: () => setActiveTab('buildings') },
                { label: 'المستأجرون والعقود', icon: Users, iconColor: 'text-[#475569]', onClick: () => setActiveTab('residents') },
                { label: 'المتأخرات والديون', icon: Clock, iconColor: 'text-[#DC2626]', onClick: () => setActiveTab('overdue') },
                { label: 'التذكير بواتساب', icon: MessageCircle, iconColor: 'text-[#0D9488]', onClick: () => setActiveTab('reminders') },
                { label: 'التقارير والكشوفات', icon: FileText, iconColor: 'text-[#475569]', onClick: () => setActiveTab('reports') },
                { label: 'استيراد Excel', icon: FileSpreadsheet, iconColor: 'text-[#0D9488]', onClick: () => openExcel() },
                { label: 'الحركات المالية', icon: History, iconColor: 'text-[#475569]', onClick: () => setActiveTab('audit') },
                { label: 'مساعد الصندوق', icon: Bot, iconColor: 'text-[#2563EB]', onClick: () => setActiveTab('assistant') },
                { label: 'إعدادات المبنى', icon: SettingsIcon, iconColor: 'text-[#475569]', onClick: () => setActiveTab('settings') },
              ].map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={() => { item.onClick(); setIsMoreMenuOpen(false); }}
                    className="min-h-[44px] px-3 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] flex items-center gap-2 text-right hover:border-[#2563EB] cursor-pointer"
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${item.iconColor}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
              <button
                onClick={onBackToLanding}
                className="min-h-[42px] text-[#64748B] hover:text-[#2563EB] font-semibold cursor-pointer"
              >
                ← الموقع التعريفي
              </button>
              <button
                onClick={onLogout}
                className="min-h-[42px] text-[#DC2626] font-bold flex items-center gap-1 cursor-pointer"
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

      {/* Receipt Preview Modal from Overview Table */}
      {selectedReceipt && (
        <ReceiptModal
          payment={selectedReceipt}
          building={currentBuilding}
          isOpen={!!selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
};
