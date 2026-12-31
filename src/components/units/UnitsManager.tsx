import React, { useState } from 'react';
import { Unit, Account, Payment, Building } from '../../types';
import { storage } from '../../services/storageService';
import { formatCurrency, calculateAccountBalance } from '../../services/financialService';
import { 
  Home, 
  Store, 
  Search, 
  Plus, 
  Edit3, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  X
} from 'lucide-react';
import { subscriptionService } from '../../services/subscriptionService';
import { ENTITLEMENTS, PLAN_LABEL } from '../../data/plans';

interface UnitsManagerProps {
  building: Building;
  onRefresh: () => void;
}

export const UnitsManager: React.FC<UnitsManagerProps> = ({ building, onRefresh }) => {
  const units = storage.getUnits(building.id);
  const accounts = storage.getAccounts(building.id);
  const payments = storage.getPayments(building.id);

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'apartment' | 'shop'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'occupied' | 'vacant'>('all');
  const [filterFloor, setFilterFloor] = useState<string>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);
  const planId = subscriptionService.planId();
  const maxUnits = ENTITLEMENTS[planId].maxUnits;
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);

  // Form states
  const [unitNumber, setUnitNumber] = useState('');
  const [floor, setFloor] = useState(1);
  const [type, setType] = useState<'apartment' | 'shop'>('apartment');
  const [subscription, setSubscription] = useState(building.defaultSubscription || 150);

  const currency = building.currency || '₪';

  const openAddModal = () => {
    setLimitError(null);
    if (storage.getUnits(building.id).length >= maxUnits) {
      setLimitError(`باقتك (${PLAN_LABEL[planId]}) تسمح بحد أقصى ${maxUnits} وحدة. رقِّ الباقة لإضافة المزيد.`);
      return;
    }
    setEditingUnit(null);
    setUnitNumber('');
    setFloor(1);
    setType('apartment');
    setSubscription(building.defaultSubscription || 150);
    setIsModalOpen(true);
  };

  const openEditModal = (u: Unit) => {
    setEditingUnit(u);
    setUnitNumber(u.unitNumber);
    setFloor(u.floor);
    setType(u.type);
    setSubscription(u.monthlySubscription);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitNumber.trim()) return;
    if (!editingUnit && storage.getUnits(building.id).length >= maxUnits) {
      setLimitError(`باقتك (${PLAN_LABEL[planId]}) تسمح بحد أقصى ${maxUnits} وحدة. رقِّ الباقة لإضافة المزيد.`);
      setIsModalOpen(false);
      return;
    }

    const unitToSave: Unit = {
      id: editingUnit ? editingUnit.id : 'u-' + Date.now().toString(36),
      buildingId: building.id,
      unitNumber: unitNumber.trim(),
      floor: Number(floor) || 0,
      type,
      status: editingUnit ? editingUnit.status : 'vacant',
      monthlySubscription: Number(subscription) || building.defaultSubscription,
      accountId: editingUnit?.accountId,
      residentName: editingUnit?.residentName,
    };

    storage.saveUnit(unitToSave);
    setIsModalOpen(false);
    onRefresh();
  };

  const handleDelete = (id: string, num: string) => {
    if (confirm(`هل أنت متأكد من حذف الوحدة "${num}"؟`)) {
      storage.deleteUnit(id);
      onRefresh();
    }
  };

  // Map units to include financial balance & account
  const enrichedUnits = units.map(u => {
    const acc = accounts.find(a => a.unitId === u.id || a.unitNumber.toLowerCase() === u.unitNumber.toLowerCase());
    let balance = 0;
    let statusLabel = 'شاغرة';

    if (acc) {
      const calc = calculateAccountBalance(acc, payments);
      balance = calc.outstanding;
      statusLabel = balance === 0 ? 'مسدد' : 'متأخر';
    }

    return {
      ...u,
      account: acc,
      residentName: acc ? acc.name : u.residentName || 'شاغرة',
      username: acc ? acc.username : '—',
      outstanding: balance,
      financialStatus: statusLabel,
    };
  });

  const floorsList = Array.from(new Set(units.map(u => u.floor.toString()))).sort((a, b) => Number(a) - Number(b));

  const filtered = enrichedUnits.filter(u => {
    const matchesSearch =
      u.unitNumber.toLowerCase().includes(search.toLowerCase()) ||
      u.residentName.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase());

    const matchesType = filterType === 'all' || u.type === filterType;
    const matchesStatus =
      filterStatus === 'all' ||
      (filterStatus === 'occupied' && u.account) ||
      (filterStatus === 'vacant' && !u.account);
    const matchesFloor = filterFloor === 'all' || u.floor.toString() === filterFloor;

    return matchesSearch && matchesType && matchesStatus && matchesFloor;
  });

  return (
    <div className="space-y-4 sm:space-y-6">
      
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">الوحدات والمحلات التجارية</h2>
            <span className="text-xs bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-full">
              {units.length} وحدة
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            إدارة أرقام الشقق والمحلات التجارية، الطوابق، والاشتراكات الشهرية المحددة.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة وحدة جديدة</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-center gap-2.5">
        <div className="relative flex-1 w-full">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="البحث برقم الوحدة، اسم الساكن، أو اسم المستخدم..."
            className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-4 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-amber-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value as any)}
            className="flex-1 sm:flex-none min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل الأنواع</option>
            <option value="apartment">شقق سكنية</option>
            <option value="shop">محلات تجارية</option>
          </select>

          <select
            value={filterFloor}
            onChange={e => setFilterFloor(e.target.value)}
            className="flex-1 sm:flex-none min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل الطوابق</option>
            {floorsList.map(fl => (
              <option key={fl} value={fl}>
                الطابق {fl === '0' ? 'الأرضي' : fl}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as any)}
            className="flex-1 sm:flex-none min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل الحالات</option>
            <option value="occupied">مشغولة</option>
            <option value="vacant">شاغرة</option>
          </select>
        </div>
      </div>

      {/* Mobile Card List View */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
            لا توجد وحدات مطابقة لمعايير البحث.
          </div>
        ) : (
          filtered.map(u => (
            <div key={u.id} className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                    u.type === 'shop' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-800'
                  }`}>
                    {u.type === 'shop' ? <Store className="w-4 h-4" /> : <Home className="w-4 h-4" />}
                  </div>
                  <div>
                    <span className="font-bold text-slate-900 text-sm block">وحدة {u.unitNumber}</span>
                    <span className="text-[11px] text-slate-400">
                      {u.type === 'shop' ? 'محل تجاري' : 'شقة'} · الطابق {u.floor === 0 ? 'الأرضي' : u.floor}
                    </span>
                  </div>
                </div>

                {u.account ? (
                  u.outstanding === 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      <CheckCircle2 className="w-3 h-3" />
                      مسدد
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
                      <Clock className="w-3 h-3" />
                      متأخر {formatCurrency(u.outstanding, currency)}
                    </span>
                  )
                ) : (
                  <span className="text-[11px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                    شاغرة
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg">
                <div>
                  <span className="text-slate-400 text-[10px] block">الساكن / الشاغل</span>
                  <span className="font-bold text-slate-800">{u.residentName}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block">الاشتراك الشهري</span>
                  <span className="font-bold text-slate-900">{formatCurrency(u.monthlySubscription, currency)}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-400 font-mono text-[11px]">
                  {u.username !== '—' ? `@${u.username}` : ''}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(u)}
                    className="min-h-[38px] px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-xs flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>
                  <button
                    onClick={() => handleDelete(u.id, u.unitNumber)}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">رقم الوحدة</th>
                <th className="py-3.5 px-4">النوع والطابق</th>
                <th className="py-3.5 px-4">اسم الساكن / المستأجر</th>
                <th className="py-3.5 px-4">اسم المستخدم</th>
                <th className="py-3.5 px-4">الاشتراك الشهري</th>
                <th className="py-3.5 px-4">المتأخرات</th>
                <th className="py-3.5 px-4">حالة الحساب</th>
                <th className="py-3.5 px-4 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    لا توجد وحدات تطابق معايير البحث المحددة.
                  </td>
                </tr>
              ) : (
                filtered.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900 flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                        u.type === 'shop' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-800'
                      }`}>
                        {u.type === 'shop' ? <Store className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
                      </div>
                      <span>{u.unitNumber}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <span>{u.type === 'shop' ? 'محل تجاري' : 'شقة سكنية'}</span>
                      <span className="text-slate-400 text-[11px] block">
                        الطابق: {u.floor === 0 ? 'الأرضي' : u.floor}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {u.account ? (
                        <div className="font-semibold text-slate-800">{u.residentName}</div>
                      ) : (
                        <span className="text-slate-400 italic">شاغرة (بدون ساكن)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      {u.username !== '—' ? u.username : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {formatCurrency(u.monthlySubscription, currency)}
                    </td>
                    <td className="py-3.5 px-4">
                      {u.account ? (
                        <span className={`font-bold ${u.outstanding > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                          {formatCurrency(u.outstanding, currency)}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {u.account ? (
                        u.outstanding === 0 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                            <CheckCircle2 className="w-3 h-3" />
                            مسدد
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                            <Clock className="w-3 h-3" />
                            متأخر
                          </span>
                        )
                      ) : (
                        <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                          شاغرة
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => openEditModal(u)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="تعديل الوحدة"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(u.id, u.unitNumber)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="حذف الوحدة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Unit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-t-3xl md:rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom md:zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingUnit ? `تعديل الوحدة ${editingUnit.unitNumber}` : 'إضافة وحدة جديدة'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              {limitError && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">{limitError}</div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">رقم أو اسم الوحدة *</label>
                <input
                  type="text"
                  required
                  value={unitNumber}
                  onChange={e => setUnitNumber(e.target.value)}
                  placeholder="مثال: شقة 10، محل 2..."
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">نوع الوحدة *</label>
                  <select
                    value={type}
                    onChange={e => setType(e.target.value as 'apartment' | 'shop')}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-bold focus:outline-none focus:border-amber-500"
                  >
                    <option value="apartment">شقة سكنية</option>
                    <option value="shop">محل تجاري</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">الطابق *</label>
                  <input
                    type="number"
                    required
                    value={floor}
                    onChange={e => setFloor(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  الاشتراك الشهري الافتراضي ({currency}) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={subscription}
                  onChange={e => setSubscription(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 font-black focus:outline-none focus:border-amber-500"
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
                  حفظ الوحدة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
