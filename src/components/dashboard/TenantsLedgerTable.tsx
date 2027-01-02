import React, { useMemo, useState } from 'react';
import { Account, Building, Payment } from '../../types';
import { calculateAccountBalance, formatCurrency } from '../../services/financialService';
import { Search, CreditCard, FileText, Eye, MessageCircle } from 'lucide-react';
import {
  buildWhatsAppLink,
  renderReminderMessage,
  whatsappReminderService,
} from '../../services/whatsappReminderService';

interface TenantsLedgerTableProps {
  building: Building;
  accounts: Account[];
  payments: Payment[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRecordPayment: () => void;
  onViewStatement: (accountId: string) => void;
  onViewReceipt: (payment: Payment) => void;
}

type StatusFilter = 'all' | 'paid' | 'pending' | 'overdue';

export const TenantsLedgerTable: React.FC<TenantsLedgerTableProps> = ({
  building,
  accounts,
  payments,
  searchQuery,
  onSearchChange,
  onRecordPayment,
  onViewStatement,
  onViewReceipt,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const currency = building.currency || '₪';

  const rows = useMemo(() => {
    return accounts.map(acc => {
      const bal = calculateAccountBalance(acc, payments);
      const accPayments = payments
        .filter(p => p.accountId === acc.id || p.unitNumber === acc.unitNumber)
        .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));
      const latestPayment = accPayments[0] || null;

      let state: 'paid' | 'pending' | 'overdue' = 'paid';
      if (bal.outstanding > 0) {
        state = bal.totalPaid > 0 ? 'pending' : 'overdue';
      }

      return {
        account: acc,
        balance: bal,
        latestPayment,
        state,
      };
    });
  }, [accounts, payments]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter(r => {
      if (statusFilter !== 'all' && r.state !== statusFilter) return false;
      if (!q) return true;
      return (
        r.account.name.toLowerCase().includes(q) ||
        r.account.unitNumber.toLowerCase().includes(q) ||
        building.name.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, searchQuery, building.name]);

  const counts = useMemo(() => ({
    all: rows.length,
    paid: rows.filter(r => r.state === 'paid').length,
    pending: rows.filter(r => r.state === 'pending').length,
    overdue: rows.filter(r => r.state === 'overdue').length,
  }), [rows]);

  const renderBadge = (state: 'paid' | 'pending' | 'overdue') => {
    if (state === 'paid') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#166534] whitespace-nowrap">
          مدفوع
        </span>
      );
    }
    if (state === 'pending') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#92400E] whitespace-nowrap">
          قيد الانتظار
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#991B1B] whitespace-nowrap">
        متأخر
      </span>
    );
  };

  return (
    <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      {/* Table Header & Controls */}
      <div className="p-4 sm:p-5 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#0F172A]">سجل دفعات المستأجرين</h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            متابعة حالة السداد لكل وحدة في {building.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Filter Tabs */}
          <div className="inline-flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-xl border border-[#E2E8F0] overflow-x-auto no-scrollbar">
            {([
              { id: 'all', label: `الكل (${counts.all})` },
              { id: 'paid', label: `مدفوع (${counts.paid})` },
              { id: 'pending', label: `قيد الانتظار (${counts.pending})` },
              { id: 'overdue', label: `متأخر (${counts.overdue})` },
            ] as const).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#2563EB] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Inline search for mobile */}
          <div className="relative md:hidden w-full">
            <Search className="w-4 h-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="ابحث برقم الشقة أو اسم المستأجر..."
              className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pr-9 pl-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8]"
            />
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-right text-xs">
          <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="py-3 px-4 font-bold whitespace-nowrap">المستأجر</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">العمارة / الشقة</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">قيمة الاشتراك</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">المتبقي</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">تاريخ آخر دفعة</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap">الحالة</th>
              <th className="py-3 px-4 font-bold whitespace-nowrap text-center">إجراءات سريعة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#64748B]">
                  لا توجد نتائج مطابقة للبحث أو التصفية الحالية.
                </td>
              </tr>
            ) : (
              filtered.map(({ account, balance, latestPayment, state }) => {
                const initials = account.name.trim().split(' ').slice(0, 2).map(w => w[0]).join('');
                return (
                  <tr key={account.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5 min-w-[160px]">
                        <div className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#2563EB] font-bold text-[11px] flex items-center justify-center shrink-0">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#0F172A] truncate">{account.name}</div>
                          <div className="text-[10px] text-[#64748B] truncate">
                            {account.type === 'shop' ? 'محل تجاري' : 'شقة سكنية'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-[#0F172A]">{building.name}</div>
                      <div className="text-[11px] text-[#64748B]">{account.unitNumber}</div>
                    </td>
                    <td className="py-3 px-4 font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatCurrency(account.monthlySubscription, currency)}
                    </td>
                    <td className={`py-3 px-4 font-bold tabular-nums whitespace-nowrap ${balance.outstanding > 0 ? 'text-[#991B1B]' : 'text-[#166534]'}`}>
                      {formatCurrency(balance.outstanding, currency)}
                    </td>
                    <td className="py-3 px-4 text-[#64748B] tabular-nums whitespace-nowrap">
                      {latestPayment ? latestPayment.paymentDate : 'لم يُسجل بعد'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {renderBadge(state)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        {latestPayment && (
                          <button
                            type="button"
                            onClick={() => onViewReceipt(latestPayment)}
                            title="عرض آخر إيصال"
                            className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#475569] hover:text-[#2563EB] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onViewStatement(account.id)}
                          title="كشف الحساب"
                          className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#475569] hover:text-[#0D9488] hover:border-[#99F6E4] hover:bg-[#F0FDFA] transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        {(state === 'overdue' || state === 'pending') && (() => {
                          const remSettings = whatsappReminderService.getSettings(building.id);
                          const msg = renderReminderMessage(remSettings.template, {
                            account,
                            building,
                            amount: balance.outstanding,
                          });
                          const waLink = buildWhatsAppLink(account.phone, msg);
                          return (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="تذكير واتساب للمتأخر"
                              onClick={() =>
                                whatsappReminderService.addLog({
                                  buildingId: building.id,
                                  accountId: account.id,
                                  residentName: account.name,
                                  unitNumber: account.unitNumber,
                                  phone: account.phone,
                                  amount: balance.outstanding,
                                  message: msg,
                                  mode: 'manual',
                                })
                              }
                              className="p-1.5 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] text-[#0D9488] hover:bg-[#0D9488] hover:text-white transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={onRecordPayment}
                          title="تسجيل دفعة"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] hover:bg-[#2563EB] hover:text-white font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          <CreditCard className="w-3 h-3" />
                          <span>دفعة</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
