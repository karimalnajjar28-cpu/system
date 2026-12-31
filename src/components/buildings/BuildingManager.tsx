import React, { useState, useEffect } from 'react';
import { Building } from '../../types';
import { storage } from '../../services/storageService';
import { formatCurrency } from '../../services/financialService';
import { generateBuildingUnits, validateBuildingInput } from '../../services/buildingFactory';
import {
  Building2,
  Plus,
  MapPin,
  Check,
  Edit3,
  Trash2,
  X,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Home,
  Users,
  Sparkles,
} from 'lucide-react';
import { subscriptionService } from '../../services/subscriptionService';
import { ENTITLEMENTS, PLAN_LABEL } from '../../data/plans';

interface BuildingManagerProps {
  buildings: Building[];
  activeBuildingId: string;
  onSelectBuilding: (id: string) => void;
  onRefresh: () => void;
  onNavigateTab?: (tab: 'overview' | 'units' | 'residents') => void;
  autoOpenCreate?: boolean;
  onConsumeAutoOpen?: () => void;
}

export const BuildingManager: React.FC<BuildingManagerProps> = ({
  buildings,
  activeBuildingId,
  onSelectBuilding,
  onRefresh,
  onNavigateTab,
  autoOpenCreate,
  onConsumeAutoOpen,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Building | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [floors, setFloors] = useState(4);
  const [apartments, setApartments] = useState(12);
  const [shops, setShops] = useState(2);
  const [subscription, setSubscription] = useState(150);
  const [shopSubscription, setShopSubscription] = useState(200);
  const [autoGenerateUnits, setAutoGenerateUnits] = useState(true);
  const [currency, setCurrency] = useState('₪');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [notes, setNotes] = useState('');
  const [logo, setLogo] = useState('');

  // Feedback states
  const [formError, setFormError] = useState<string | null>(null);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const [createdNotice, setCreatedNotice] = useState<{ building: Building; unitsCreated: number } | null>(null);

  const planId = subscriptionService.planId();
  const ent = ENTITLEMENTS[planId];
  const canAddBuilding = ent.multiBuilding || buildings.length < 1;

  const openAddModal = () => {
    if (!canAddBuilding) {
      setLimitNotice(`باقتك (${PLAN_LABEL[planId]}) تدعم مبنى واحداً فقط. باقة الشركات تدعم إدارة عدة مبانٍ.`);
      return;
    }
    setLimitNotice(null);
    setFormError(null);
    setLogo('');
    setEditingBuilding(null);
    setName('');
    setAddress('');
    setFloors(4);
    setApartments(8);
    setShops(2);
    setSubscription(150);
    setShopSubscription(200);
    setAutoGenerateUnits(true);
    setCurrency('₪');
    setPhone('');
    setWhatsapp('');
    setNotes('');
    setIsModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenCreate) {
      openAddModal();
      onConsumeAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenCreate]);

  const openEditModal = (b: Building) => {
    setFormError(null);
    setEditingBuilding(b);
    setName(b.name);
    setAddress(b.address);
    setFloors(b.floors);
    setApartments(b.apartmentCount);
    setShops(b.shopCount);
    setSubscription(b.defaultSubscription);
    setShopSubscription(b.defaultSubscription);
    setAutoGenerateUnits(false);
    setCurrency(b.currency || '₪');
    setPhone(b.contactPhone);
    setWhatsapp(b.whatsappNumber);
    setNotes(b.notes || '');
    setLogo(b.logo || '');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validationError = validateBuildingInput({
      name,
      floors: Number(floors),
      apartmentCount: Number(apartments),
      shopCount: Number(shops),
      defaultSubscription: Number(subscription),
    });
    if (validationError) {
      setFormError(validationError);
      return;
    }
    if (!editingBuilding && !canAddBuilding) {
      setFormError(`باقتك (${PLAN_LABEL[planId]}) تدعم مبنى واحداً فقط.`);
      return;
    }

    const logoValue = ent.receiptLogo && logo.trim().startsWith('https://') ? logo.trim() : undefined;

    const buildingData: Building = {
      id: editingBuilding ? editingBuilding.id : 'b-' + Date.now().toString(36),
      name: name.trim(),
      address: address.trim(),
      floors: Math.max(1, Math.floor(Number(floors) || 1)),
      apartmentCount: Math.max(0, Math.floor(Number(apartments) || 0)),
      shopCount: Math.max(0, Math.floor(Number(shops) || 0)),
      defaultSubscription: Math.max(0, Number(subscription) || 0),
      currency: currency || '₪',
      contactPhone: phone.trim(),
      whatsappNumber: whatsapp.trim() || phone.trim(),
      notes: notes.trim(),
      logo: logoValue,
      createdAt: editingBuilding ? editingBuilding.createdAt : new Date().toISOString().split('T')[0],
    };

    storage.saveBuilding(buildingData);

    let unitsCreated = 0;
    if (!editingBuilding && autoGenerateUnits) {
      const generated = generateBuildingUnits(buildingData, {
        shopSubscription: Number(shopSubscription) >= 0 ? Number(shopSubscription) : buildingData.defaultSubscription,
      });
      storage.saveUnits(generated);
      unitsCreated = generated.length;
    }

    setIsModalOpen(false);
    if (!editingBuilding) {
      storage.setActiveBuildingId(buildingData.id);
      onSelectBuilding(buildingData.id);
      setCreatedNotice({ building: buildingData, unitsCreated });
    }
    onRefresh();
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (buildings.length <= 1) {
      setLimitNotice('يجب الإبقاء على مبنى واحد على الأقل في النظام.');
      setDeleteTarget(null);
      return;
    }
    storage.deleteBuilding(deleteTarget.id);
    setDeleteTarget(null);
    onRefresh();
  };

  const totalUnitsPreview = Math.max(0, Math.floor(Number(apartments) || 0)) + Math.max(0, Math.floor(Number(shops) || 0));

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-800">إدارة المباني والمجمعات</h2>
            <span className="text-xs bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-md">
              {buildings.length} {buildings.length === 1 ? 'مبنى' : 'مباني'} مسجلة
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            كل مبنى يمتلك وحدات وسكان واشتراكات ومصاريف منفصلة تماماً مع إنشاء الوحدات تلقائياً.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة مبنى جديد</span>
        </button>
      </div>

      {/* Created Success Banner */}
      {createdNotice && (
        <div role="status" className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-emerald-800 text-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block text-sm text-emerald-800">تم إنشاء "{createdNotice.building.name}" وتفعيله بنجاح!</span>
              <span className="text-emerald-700 mt-0.5 block">
                {createdNotice.unitsCreated > 0
                  ? `تم إنشاء ${createdNotice.unitsCreated} وحدة تلقائياً وجاهزة الآن لإضافة السكان والدفعات.`
                  : 'تم حفظ المبنى بنجاح. يمكنك إضافة الوحدات يدوياً من تبويب الوحدات.'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onNavigateTab && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onSelectBuilding(createdNotice.building.id);
                    onNavigateTab('units');
                  }}
                  className="min-h-[36px] px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>عرض الوحدات</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectBuilding(createdNotice.building.id);
                    onNavigateTab('residents');
                  }}
                  className="min-h-[36px] px-3 bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>إضافة سكان</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setCreatedNotice(null)}
              className="min-h-[36px] px-2 text-emerald-700 hover:text-emerald-900 text-xs font-bold cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      {/* Limit / Warning Notice */}
      {limitNotice && (
        <div role="alert" className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{limitNotice}</span>
          </div>
          <button type="button" onClick={() => setLimitNotice(null)} className="font-bold text-amber-800 shrink-0 cursor-pointer">
            إغلاق
          </button>
        </div>
      )}

      {/* Buildings Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {buildings.map(b => {
          const isActive = b.id === activeBuildingId;
          const units = storage.getUnits(b.id);
          const accounts = storage.getAccounts(b.id);

          return (
            <div
              key={b.id}
              className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col justify-between ${
                isActive
                  ? 'border-amber-500 shadow-md ring-2 ring-amber-500/20'
                  : 'border-slate-200 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div className="p-6">
                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-amber-500 text-slate-950 shadow-xs' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 text-base leading-tight truncate">{b.name}</h3>
                      <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[180px]">{b.address || 'بدون عنوان محدد'}</span>
                      </div>
                    </div>
                  </div>

                  {isActive ? (
                    <span className="text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0">
                      <Check className="w-3 h-3" />
                      النشط
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectBuilding(b.id)}
                      className="text-xs text-slate-600 hover:text-amber-600 font-bold border border-slate-200 hover:border-amber-400 rounded-lg px-2.5 py-1 transition-colors shrink-0 cursor-pointer"
                    >
                      تفعيل
                    </button>
                  )}
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-center text-xs">
                  <div className="p-2 bg-slate-50 rounded-lg">
                    <span className="text-slate-400 text-[10px] block">الطوابق</span>
                    <span className="font-bold text-slate-800">{b.floors}</span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-lg">
                    <span className="text-slate-400 text-[10px] block">الشقق</span>
                    <span className="font-bold text-slate-800">{b.apartmentCount}</span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-lg">
                    <span className="text-slate-400 text-[10px] block">المحلات</span>
                    <span className="font-bold text-slate-800">{b.shopCount}</span>
                  </div>
                </div>

                {/* Info List */}
                <div className="space-y-2 pt-4 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">الوحدات المُنشأة فعلياً:</span>
                    <span className="font-bold text-slate-800">{units.length} وحدة</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">الاشتراك الشهري الافتراضي:</span>
                    <span className="font-bold text-slate-800">
                      {formatCurrency(b.defaultSubscription, b.currency || '₪')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">الحسابات المسجلة:</span>
                    <span className="font-semibold text-slate-800">{accounts.length} حساب</span>
                  </div>
                  {b.contactPhone && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">هاتف التواصل:</span>
                      <span className="font-mono text-slate-700">{b.contactPhone}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    onSelectBuilding(b.id);
                    onNavigateTab?.('overview');
                  }}
                  className={`text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isActive ? 'text-amber-700' : 'text-slate-700 hover:text-amber-600'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح لوحة التحكم</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={`تعديل ${b.name}`}
                    onClick={() => openEditModal(b)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 rounded-lg transition-colors cursor-pointer"
                    title="تعديل بيانات المبنى"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`حذف ${b.name}`}
                    onClick={() => setDeleteTarget(b)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    title="حذف المبنى"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div role="dialog" aria-modal="true" className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">تأكيد حذف المبنى</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              هل أنت متأكد من حذف <strong>"{deleteTarget.name}"</strong>؟ سيتم حذف الوحدات والحسابات والدفعات المرتبطة به أيضاً.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] px-4 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="min-h-[40px] px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div role="dialog" aria-modal="true" className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <h2 className="text-base font-bold text-slate-800">
                {editingBuilding ? 'تعديل بيانات المبنى' : 'إضافة عمارة أو مجمع جديد'}
              </h2>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
              {formError && (
                <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-700">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label htmlFor="bld-name" className="block text-xs font-bold text-slate-700 mb-1">
                  اسم العمارة / المجمع *
                </label>
                <input
                  id="bld-name"
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="مثال: عمارة النور السكنية أو برج الياسمين"
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label htmlFor="bld-address" className="block text-xs font-bold text-slate-700 mb-1">
                  العنوان والموقع
                </label>
                <input
                  id="bld-address"
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="مثال: شارع القدس، حي الزهور"
                  className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="bld-floors" className="block text-xs font-bold text-slate-700 mb-1">عدد الطوابق</label>
                  <input
                    id="bld-floors"
                    type="number"
                    min="1"
                    max="100"
                    value={floors}
                    onChange={e => setFloors(parseInt(e.target.value, 10) || 1)}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="bld-apts" className="block text-xs font-bold text-slate-700 mb-1">عدد الشقق</label>
                  <input
                    id="bld-apts"
                    type="number"
                    min="0"
                    max="500"
                    value={apartments}
                    onChange={e => setApartments(parseInt(e.target.value, 10) || 0)}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="bld-shops" className="block text-xs font-bold text-slate-700 mb-1">عدد المحلات</label>
                  <input
                    id="bld-shops"
                    type="number"
                    min="0"
                    max="200"
                    value={shops}
                    onChange={e => setShops(parseInt(e.target.value, 10) || 0)}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="bld-sub" className="block text-xs font-bold text-slate-700 mb-1">
                    اشتراك الشقة الشهري
                  </label>
                  <input
                    id="bld-sub"
                    type="number"
                    min="0"
                    value={subscription}
                    onChange={e => setSubscription(parseFloat(e.target.value) || 0)}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                  />
                </div>
                {!editingBuilding && shops > 0 && (
                  <div>
                    <label htmlFor="bld-shop-sub" className="block text-xs font-bold text-slate-700 mb-1">
                      اشتراك المحل الشهري
                    </label>
                    <input
                      id="bld-shop-sub"
                      type="number"
                      min="0"
                      value={shopSubscription}
                      onChange={e => setShopSubscription(parseFloat(e.target.value) || 0)}
                      className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="bld-currency" className="block text-xs font-bold text-slate-700 mb-1">
                    رمز العملة
                  </label>
                  <select
                    id="bld-currency"
                    value={currency}
                    onChange={e => setCurrency(e.target.value)}
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                  >
                    <option value="₪">₪ (شيكل)</option>
                    <option value="$">$ (دولار)</option>
                    <option value="د.أ">د.أ (دينار أردني)</option>
                    <option value="ر.س">ر.س (ريال سعودي)</option>
                    <option value="ج.م">ج.م (جنيه مصري)</option>
                    <option value="د.إ">د.إ (درهم إماراتي)</option>
                  </select>
                </div>
              </div>

              {!editingBuilding && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-amber-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoGenerateUnits}
                      onChange={e => setAutoGenerateUnits(e.target.checked)}
                      className="w-4 h-4 accent-amber-500"
                    />
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>إنشاء الوحدات (الشقق والمحلات) تلقائياً عند الحفظ</span>
                  </label>
                  {autoGenerateUnits && (
                    <p className="text-[11px] text-amber-800 pr-6">
                      {totalUnitsPreview > 0
                        ? `سيتم إنشاء ${totalUnitsPreview} وحدة تلقائياً: ${apartments} شقة موزعة على ${floors} طوابق${shops > 0 ? ` + ${shops} محل في الطابق الأرضي` : ''}.`
                        : 'حدد عدد الشقق أو المحلات لإنشائها تلقائياً.'}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bld-phone" className="block text-xs font-bold text-slate-700 mb-1">هاتف التواصل</label>
                  <input
                    id="bld-phone"
                    type="text"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="0599000000"
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500 text-left font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="bld-whatsapp" className="block text-xs font-bold text-slate-700 mb-1">رقم WhatsApp</label>
                  <input
                    id="bld-whatsapp"
                    type="text"
                    value={whatsapp}
                    onChange={e => setWhatsapp(e.target.value)}
                    placeholder="0599000000"
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500 text-left font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="bld-logo" className="block text-xs font-bold text-slate-700 mb-1">
                  شعار المبنى على الإيصالات (رابط https)
                </label>
                {ent.receiptLogo ? (
                  <input
                    id="bld-logo"
                    type="url"
                    value={logo}
                    onChange={e => setLogo(e.target.value)}
                    placeholder="https://example.com/logo.png"
                    className="w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500 text-left font-mono"
                  />
                ) : (
                  <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                    شعار المبنى على الإيصالات متاح في باقة الشركات.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="bld-notes" className="block text-xs font-bold text-slate-700 mb-1">ملاحظات وتعليمات</label>
                <textarea
                  id="bld-notes"
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="ملاحظات حول مرافق المبنى، جدول النظافة، أو أرقام الطوارئ..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer"
                >
                  {editingBuilding ? 'حفظ التعديلات' : 'إنشاء العمارة والوحدات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
