import React, { useState } from 'react';
import { AuditLog, Building } from '../../types';
import { storage } from '../../services/storageService';
import { formatCurrency } from '../../services/financialService';
import { 
  History, 
  Search, 
  CreditCard, 
  TrendingDown, 
  UserPlus, 
  FileSpreadsheet, 
  Settings, 
  Building2,
  Clock
} from 'lucide-react';

interface AuditLogManagerProps {
  building: Building;
}

export const AuditLogManager: React.FC<AuditLogManagerProps> = ({ building }) => {
  const logs = storage.getAuditLogs(building.id);
  const currency = building.currency || '₪';

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  const filtered = logs.filter(log => {
    const matchesSearch =
      log.description.toLowerCase().includes(search.toLowerCase()) ||
      log.user.toLowerCase().includes(search.toLowerCase());
    const matchesType = filterType === 'all' || log.type === filterType;
    return matchesSearch && matchesType;
  });

  const typeConfig: Record<
    AuditLog['type'],
    { label: string; bg: string; text: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    payment: { label: 'دفعة اشتراك', bg: 'bg-emerald-100', text: 'text-emerald-800', icon: CreditCard },
    expense: { label: 'سند صرف', bg: 'bg-rose-100', text: 'text-rose-800', icon: TrendingDown },
    account_create: { label: 'إضافة حساب', bg: 'bg-blue-100', text: 'text-blue-800', icon: UserPlus },
    account_update: { label: 'تعديل حساب', bg: 'bg-sky-100', text: 'text-sky-800', icon: UserPlus },
    import: { label: 'استيراد إكسل', bg: 'bg-amber-100', text: 'text-amber-800', icon: FileSpreadsheet },
    settings: { label: 'تعديل إعدادات', bg: 'bg-slate-100', text: 'text-slate-800', icon: Settings },
    building_create: { label: 'إنشاء مبنى', bg: 'bg-purple-100', text: 'text-purple-800', icon: Building2 },
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-800">سجل الحركات والتدقيق المالي (Audit Log)</h2>
            <span className="text-xs bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-md">
              {logs.length} حركة مسجلة
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            سجل غير قابل للتعديل يوثق كافة العمليات المالية والإدارية التي تمت على مبنى <span className="font-semibold text-slate-700">{building.name}</span> لضمان النزاهة والشفافية التامة.
          </p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="البحث بالبيان أو اسم المستخدم أو الإجراء..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-4 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
          />
        </div>

        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-amber-500"
        >
          <option value="all">كل أنواع الحركات</option>
          <option value="payment">دفعات الاشتراكات</option>
          <option value="expense">المصاريف وسندات الصرف</option>
          <option value="account_create">إضافة حسابات</option>
          <option value="import">عمليات استيراد Excel</option>
          <option value="settings">الإعدادات والمبنى</option>
        </select>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">نوع الحركة</th>
                <th className="py-3.5 px-4">الوصف والتفاصيل</th>
                <th className="py-3.5 px-4">القيمة المالية</th>
                <th className="py-3.5 px-4">المستخدم المنفذ</th>
                <th className="py-3.5 px-4">التاريخ والوقت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    لا توجد حركات مسجلة تطابق البحث.
                  </td>
                </tr>
              ) : (
                filtered.map(item => {
                  const cfg = typeConfig[item.type] || {
                    label: item.type,
                    bg: 'bg-slate-100',
                    text: 'text-slate-800',
                    icon: Clock,
                  };
                  const Icon = cfg.icon;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold ${cfg.bg} ${cfg.text}`}>
                          <Icon className="w-3.5 h-3.5" />
                          {cfg.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800 max-w-md">
                        {item.description}
                      </td>
                      <td className="py-3.5 px-4 font-bold">
                        {item.amount !== undefined ? (
                          <span className={item.type === 'expense' ? 'text-rose-600' : 'text-emerald-600'}>
                            {item.type === 'expense' ? '-' : '+'}
                            {formatCurrency(item.amount, currency)}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {item.user}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                        {item.date} · {item.time}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
