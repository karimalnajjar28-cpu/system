import React, { useState } from 'react';
import { Account, Building, Unit } from '../../types';
import { storage } from '../../services/storageService';
import { supabase } from '../../services/supabaseClient';
import { createLocalMemberPassword } from '../../services/localAuthService';
import { formatCurrency, calculateAccountBalance } from '../../services/financialService';
import { exportToExcel } from '../../services/exportService';
import { 
  Users, 
  Plus, 
  Search, 
  Phone, 
  Home, 
  Store, 
  CheckCircle2, 
  Clock, 
  Edit3, 
  Trash2, 
  X,
  CreditCard,
  FileText,
  MessageCircle,
  FileSpreadsheet
} from 'lucide-react';

interface ResidentsManagerProps {
  building: Building;
  onRefresh: () => void;
  onSelectAccountStatements?: (accountId: string) => void;
}

/**
 * رابط تذكير واتساب بالمتأخرات. لا يرسل شيئاً تلقائياً:
 * يفتح واتساب برسالة جاهزة، والمستخدم يراجعها ويضغط إرسال بنفسه.
 * يعتمد فقط على الهاتف والرصيد المحسوب والمبلغ الموجود في الحساب.
 */
const buildReminderUrl = (
  acc: Account,
  outstanding: number,
  currency: string,
  buildingName: string,
): string | null => {
  let digits = (acc.phone || '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  // الرقم المحلي (يبدأ بصفر) يُحوَّل لصيغة دولية: 0599... -> 970599...
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = '970' + digits.slice(1);
  const text =
    `السلام عليكم ${acc.name}،\n` +
    `نذكّركم بوجود متأخرات على ${acc.type === 'shop' ? 'المحل' : 'الوحدة'} ${acc.unitNumber} في ${buildingName}.\n` +
    `المبلغ المتبقي: ${formatCurrency(outstanding, currency)}\n\n` +
    `نرجو التكرم بالتسديد في أقرب وقت. شكراً لتعاونكم.\n` +
    `صندوقي - منصة إدارة أموال المباني`;
  return `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`;
};

export const ResidentsManager: React.FC<ResidentsManagerProps> = ({
  building,
  onRefresh,
  onSelectAccountStatements,
}) => {
  const accounts = storage.getAccounts(building.id);
  const units = storage.getUnits(building.id);
  const payments = storage.getPayments(building.id);

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'resident' | 'shop'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'overdue'>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newLogin, setNewLogin] = useState<{ username: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [type, setType] = useState<'resident' | 'shop'>('resident');
  const [unitId, setUnitId] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [subscription, setSubscription] = useState(building.defaultSubscription || 150);
  const [joinedDate, setJoinedDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

  const currency = building.currency || '₪';

  const openAddModal = () => {
    setEditingAccount(null);
    setName('');
    setType('resident');
    setUnitId(units[0]?.id || '');
    setUsername('');
    setPhone('');
    setSubscription(building.defaultSubscription || 150);
    setJoinedDate(new Date().toISOString().split('T')[0]);
    setNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (acc: Account) => {
    setEditingAccount(acc);
    setName(acc.name);
    setType(acc.type);
    setUnitId(acc.unitId);
    setUsername(acc.username);
    setPhone(acc.phone);
    setSubscription(acc.monthlySubscription);
    setJoinedDate(acc.joinedDate);
    setNotes(acc.notes || '');
    setIsModalOpen(true);
  };

  const LOGIN_ERRORS: Record<string, string> = {
    invalid_username: 'اسم الدخول لازم يكون حروفاً إنجليزية وأرقاماً فقط (3 إلى 30 حرفاً).',
    username_taken: 'اسم الدخول مستخدم من قبل. اختر اسماً آخر.',
    forbidden: 'ليس لديك صلاحية لإنشاء دخول. سجّل الدخول كمدير.',
    forbidden_building: 'هذا المبنى غير مسموح لك به.',
    save_failed: 'تعذّر حفظ الحساب على السيرفر. حاول مرة أخرى.',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const selectedUnit = units.find(u => u.id === unitId);
    const unitNumber = selectedUnit ? selectedUnit.unitNumber : 'غير محدد';
    const floor = selectedUnit ? selectedUnit.floor : 1;
    const finalUsername = (username.trim() || `user_${Date.now().toString().slice(-4)}`).toLowerCase();

    if (!editingAccount && !/^[a-z0-9_.-]{3,30}$/.test(finalUsername)) {
      alert(LOGIN_ERRORS.invalid_username);
      return;
    }

    const accountToSave: Account = {
      id: editingAccount ? editingAccount.id : 'acc-' + Date.now().toString(36),
      buildingId: building.id,
      unitId,
      unitNumber,
      floor,
      name: name.trim(),
      type,
      username: finalUsername,
      phone: phone.trim(),
      monthlySubscription: Number(subscription) || building.defaultSubscription,
      joinedDate,
      notes: notes.trim(),
    };

    storage.saveAccount(accountToSave);

    // حساب جديد: ننشئ له دخولاً في Supabase عبر الخادم، أو محلياً عند عدم إعداد Supabase.
    if (!editingAccount) {
      if (supabase) {
        const { data, error } = await supabase.functions.invoke('manage-login', {
          body: { action: 'create', account: accountToSave },
        });
        if (error || !data?.password) {
          let code = '';
          try {
            code = (await (error as any)?.context?.json())?.error ?? '';
          } catch {
            code = '';
          }
          storage.deleteAccount(accountToSave.id);
          alert(LOGIN_ERRORS[code] ?? 'تعذّر إنشاء دخول الحساب. حاول مرة أخرى.');
          return;
        }
        setNewLogin({ username: data.username, password: data.password });
        setCopied(false);
      } else {
        const creds = await createLocalMemberPassword(accountToSave.id, accountToSave.username);
        setNewLogin(creds);
        setCopied(false);
      }
    }

    setIsModalOpen(false);
    onRefresh();
  };

  const handleDelete = (id: string, accName: string) => {
    if (confirm(`هل أنت متأكد من حذف الحساب "${accName}"؟`)) {
      storage.deleteAccount(id);
      onRefresh();
    }
  };

  const enrichedAccounts = accounts.map(acc => {
    const balance = calculateAccountBalance(acc, payments);
    return {
      ...acc,
      financials: balance,
    };
  });

  const filtered = enrichedAccounts.filter(acc => {
    const matchesSearch =
      acc.name.toLowerCase().includes(search.toLowerCase()) ||
      acc.unitNumber.toLowerCase().includes(search.toLowerCase()) ||
      acc.phone.includes(search) ||
      acc.username.toLowerCase().includes(search.toLowerCase());

    const matchesType = filterType === 'all' || acc.type === filterType;
    const matchesStatus =
      filterStatus === 'all' ||
      (filterStatus === 'paid' && acc.financials.outstanding === 0) ||
      (filterStatus === 'overdue' && acc.financials.outstanding > 0);

    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">سجل السكان وأصحاب المحلات</h2>
            <span className="text-xs bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-full">
              {accounts.length} حساب مسجل
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            إدارة بيانات شاغلي الوحدات، أرقام التواصل، والاشتراكات الشهرية المخصصة.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة ساكن / صاحب محل</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-center gap-2.5">
        <div className="relative flex-1 w-full">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="البحث بالاسم، رقم الوحدة، رقم الهاتف، أو اسم المستخدم..."
            className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-4 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-amber-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        </div>

        <button
          onClick={() =>
            exportToExcel(
              `حسابات-${building.name}`,
              'الحسابات',
              [
                { header: 'الاسم', value: a => a.financials.name },
                { header: 'الوحدة', value: a => a.unitNumber },
                { header: 'النوع', value: a => (a.type === 'shop' ? 'محل' : 'شقة') },
                { header: 'الهاتف', value: a => a.phone || '' },
                { header: 'الاشتراك الشهري', value: a => a.monthlySubscription },
                { header: 'المدفوع', value: a => a.financials.totalPaid },
                { header: 'المتأخرات', value: a => a.financials.outstanding },
                { header: 'الحالة', value: a => (a.financials.outstanding === 0 ? 'مسدد' : 'متأخر') },
              ],
              filtered,
            )
          }
          disabled={filtered.length === 0}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 bg-white border border-slate-200 hover:bg-slate-50 text-emerald-700 rounded-xl text-xs font-bold disabled:opacity-50"
        >
          <FileSpreadsheet className="w-4 h-4" />
          تصدير Excel
        </button>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value as any)}
            className="flex-1 sm:flex-none min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل الحسابات</option>
            <option value="resident">سكان الشقق</option>
            <option value="shop">المحلات التجارية</option>
          </select>

          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as any)}
            className="flex-1 sm:flex-none min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل الحالات المالية</option>
            <option value="paid">مسدد بالكامل</option>
            <option value="overdue">عليه متأخرات ديون</option>
          </select>
        </div>
      </div>

      {/* Mobile Card List View */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
            لا توجد حسابات مطابقة لمعايير البحث.
          </div>
        ) : (
          filtered.map(acc => {
            const isPaid = acc.financials.outstanding === 0;
            return (
              <div key={acc.id} className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                      acc.type === 'shop' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-800'
                    }`}>
                      {acc.type === 'shop' ? <Store className="w-4 h-4" /> : <Home className="w-4 h-4" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm leading-tight">{acc.name}</h4>
                      <span className="text-[11px] text-slate-400">
                        وحدة {acc.unitNumber} ({acc.type === 'shop' ? 'محل' : 'شقة'})
                      </span>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded ${
                      isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {isPaid ? 'مسدد' : `متأخر: ${formatCurrency(acc.financials.outstanding, currency)}`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg">
                  <div>
                    <span className="text-slate-400 text-[10px] block">الاشتراك الشهري</span>
                    <span className="font-bold text-slate-800">{formatCurrency(acc.monthlySubscription, currency)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">إجمالي ما دفعه</span>
                    <span className="font-bold text-emerald-600">{formatCurrency(acc.financials.totalPaid, currency)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <div className="flex items-center gap-2">
                    {acc.phone && (
                      <a
                        href={`tel:${acc.phone}`}
                        className="min-h-[36px] px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center gap-1 font-mono text-[11px]"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{acc.phone}</span>
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {!isPaid && buildReminderUrl(acc, acc.financials.outstanding, currency, building.name) && (
                      <a
                        href={buildReminderUrl(acc, acc.financials.outstanding, currency, building.name)!}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg text-[11px] font-bold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>تذكير واتساب</span>
                      </a>
                    )}
                    {onSelectAccountStatements && (
                      <button
                        onClick={() => onSelectAccountStatements(acc.id)}
                        className="min-h-[36px] px-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-lg font-bold text-xs flex items-center gap-1"
                        title="كشف الحساب"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>الكشف</span>
                      </button>
                    )}
                    <button
                      onClick={() => openEditModal(acc)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(acc.id, acc.name)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">اسم الساكن / المحل</th>
                <th className="py-3.5 px-4">الوحدة والنوع</th>
                <th className="py-3.5 px-4">اسم الدخول</th>
                <th className="py-3.5 px-4">الهاتف</th>
                <th className="py-3.5 px-4">الاشتراك</th>
                <th className="py-3.5 px-4">المدفوع</th>
                <th className="py-3.5 px-4">المتأخرات</th>
                <th className="py-3.5 px-4">الحالة</th>
                <th className="py-3.5 px-4 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    لا توجد حسابات مطابقة لمعايير البحث.
                  </td>
                </tr>
              ) : (
                filtered.map(acc => {
                  const isPaid = acc.financials.outstanding === 0;
                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {acc.name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <span>وحدة {acc.unitNumber}</span>
                        <span className="text-slate-400 text-[11px] block">
                          {acc.type === 'shop' ? 'محل تجاري' : 'شقة'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">
                        @{acc.username}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600">
                        {acc.phone || <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {formatCurrency(acc.monthlySubscription, currency)}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-emerald-600">
                        {formatCurrency(acc.financials.totalPaid, currency)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`font-black ${isPaid ? 'text-slate-400' : 'text-rose-600'}`}>
                          {formatCurrency(acc.financials.outstanding, currency)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded ${
                            isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          {isPaid ? 'مسدد' : 'متأخر'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {onSelectAccountStatements && (
                            <button
                              onClick={() => onSelectAccountStatements(acc.id)}
                              className="min-h-[34px] px-2 text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors text-[11px] font-bold"
                              title="عرض كشف الحساب"
                            >
                              كشف الحساب
                            </button>
                          )}
                          {!isPaid && buildReminderUrl(acc, acc.financials.outstanding, currency, building.name) && (
                            <a
                              href={buildReminderUrl(acc, acc.financials.outstanding, currency, building.name)!}
                              target="_blank"
                              rel="noreferrer"
                              className="min-h-[34px] px-2 inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors text-[11px] font-bold"
                              title="إرسال تذكير بالمتأخرات عبر واتساب"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>تذكير</span>
                            </a>
                          )}
                          <button
                            onClick={() => openEditModal(acc)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                            title="تعديل الحساب"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(acc.id, acc.name)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                            title="حذف الحساب"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Add / Edit Account Modal */}
      {newLogin && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4" dir="rtl">
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-xl">
            <h3 className="text-base font-black text-slate-900">تم إنشاء دخول الحساب</h3>
            <p className="mt-2 text-xs text-slate-500">انسخ كلمة المرور وأرسلها للساكن الآن. لن تظهر مرة أخرى.</p>
            <div className="mt-4 space-y-2">
              <div className="text-xs text-slate-500">اسم الدخول</div>
              <div className="font-mono text-sm font-bold text-slate-800 text-left select-all">{newLogin.username}</div>
              <div className="text-xs text-slate-500 pt-2">كلمة المرور</div>
              <div className="font-mono text-sm font-bold text-slate-800 text-left select-all break-all">{newLogin.password}</div>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(newLogin.password);
                  setCopied(true);
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {copied ? 'تم النسخ' : 'نسخ كلمة المرور'}
              </button>
              <button
                type="button"
                onClick={() => setNewLogin(null)}
                className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white"
              >
                تم، أغلق
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom md:zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingAccount ? `تعديل حساب ${editingAccount.name}` : 'إضافة حساب جديد (ساكن أو محل)'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">الاسم الثلاثي أو اسم المنشأة *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="مثال: خالد محمد عبد الرحمن، صيدلية النور..."
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">نوع الشاغل *</label>
                  <select
                    value={type}
                    onChange={e => setType(e.target.value as 'resident' | 'shop')}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-bold focus:outline-none focus:border-amber-500"
                  >
                    <option value="resident">ساكن شقة</option>
                    <option value="shop">محل تجاري</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">الوحدة المخصصة *</label>
                  <select
                    value={unitId}
                    onChange={e => setUnitId(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-bold focus:outline-none focus:border-amber-500"
                  >
                    {units.map(u => (
                      <option key={u.id} value={u.id}>
                        وحدة {u.unitNumber} ({u.type === 'shop' ? 'محل' : 'شقة'}) - طابق {u.floor}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم تسجيل الدخول</label>
                  <input
                    type="text"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="مثال: apt4 أو khalid"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-mono focus:outline-none focus:border-amber-500 text-left"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">كلمة المرور لا تُحفظ في النظام. تُضبط من إدارة الدخول في السيرفر.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم الهاتف (واتساب)</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="059xxxxxxx"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-mono focus:outline-none focus:border-amber-500 text-left"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الاشتراك الشهري ({currency}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={subscription}
                    onChange={e => setSubscription(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-black focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ملاحظات إضافية</label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="مثال: مستأجر حتى نهاية العام، مالك أصلي..."
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                >
                  حفظ الحساب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
