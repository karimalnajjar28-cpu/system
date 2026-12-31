import React, { useState } from 'react';
import { Building } from '../../types';
import { storage } from '../../services/storageService';
import { downloadBackup, validateBackup, restoreBackup, BackupFile } from '../../services/backupService';
import { 
  Settings as SettingsIcon, 
  Save, 
  RotateCcw, 
  CheckCircle2, 
  Building2, 
  Phone, 
  DollarSign, 
  Bell,
  Lock,
  Database,
  Download,
  Upload
} from 'lucide-react';

interface SettingsManagerProps {
  building: Building;
  onRefresh: () => void;
}

export const SettingsManager: React.FC<SettingsManagerProps> = ({ building, onRefresh }) => {
  const [name, setName] = useState(building.name);
  const [address, setAddress] = useState(building.address);
  const [currency, setCurrency] = useState(building.currency || '₪');
  const [defaultSubscription, setDefaultSubscription] = useState(building.defaultSubscription || 150);
  const [contactPhone, setContactPhone] = useState(building.contactPhone || '');
  const [whatsappNumber, setWhatsappNumber] = useState(building.whatsappNumber || '');
  const [floors, setFloors] = useState(building.floors || 4);
  const [apartmentCount, setApartmentCount] = useState(building.apartmentCount || 12);
  const [shopCount, setShopCount] = useState(building.shopCount || 2);
  const [notes, setNotes] = useState(building.notes || '');

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // نفرغ الحقل ليقدر يختار نفس الملف مرة ثانية
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const error = validateBackup(parsed);
      if (error) {
        setBackupMessage({ type: 'err', text: error });
        return;
      }
      const ok = window.confirm(
        'سيتم رفع بيانات النسخة إلى السيرفر ودمجها مع البيانات الحالية (السجلات الموجودة ستُحدَّث، ولن يُحذف شيء). هل تريد المتابعة؟'
      );
      if (!ok) return;
      await restoreBackup(parsed as BackupFile);
      window.location.reload();
    } catch {
      setBackupMessage({ type: 'err', text: 'تعذّرت قراءة الملف. تأكد أنه ملف JSON من صندوقي.' });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const updated: Building = {
      ...building,
      name: name.trim(),
      address: address.trim(),
      currency,
      defaultSubscription: Number(defaultSubscription) || 100,
      contactPhone: contactPhone.trim(),
      whatsappNumber: whatsappNumber.trim(),
      floors: Number(floors) || 1,
      apartmentCount: Number(apartmentCount) || 0,
      shopCount: Number(shopCount) || 0,
      notes: notes.trim(),
    };

    storage.saveBuilding(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
    onRefresh();
  };

  // لا نعيد البيانات التجريبية لأنها تكتب فوق بيانات السيرفر المشتركة. نحدّث الكاش من السيرفر فقط.
  const handleResetDemo = async () => {
    if (confirm('هل تريد تحديث البيانات من السيرفر؟ أي تعديل لم يُحفظ سيضيع.')) {
      const ok = await storage.hydrate();
      onRefresh();
      alert(ok ? 'تم تحديث البيانات من السيرفر.' : 'تعذّر تحديث البيانات. تحقق من الاتصال.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-800">إعدادات الصندوق والمبنى</h2>
            <span className="text-xs bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-md">
              {building.name}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            تخصيص الهوية والعملة المعتمدة وأرقام التواصل وقيمة الاشتراكات الافتراضية لهذا المبنى.
          </p>
        </div>

        {savedSuccess && (
          <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            تم حفظ التعديلات بنجاح!
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card 1: General Info */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="w-5 h-5 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-800">بيانات المبنى والعنوان</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">اسم المبنى أو المجمع *</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500 font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">العنوان والموقع</label>
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">عدد الطوابق</label>
              <input
                type="number"
                min="1"
                value={floors}
                onChange={e => setFloors(parseInt(e.target.value) || 1)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">عدد الشقق السكنية</label>
              <input
                type="number"
                min="0"
                value={apartmentCount}
                onChange={e => setApartmentCount(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">عدد المحلات التجارية</label>
              <input
                type="number"
                min="0"
                value={shopCount}
                onChange={e => setShopCount(parseInt(e.target.value) || 0)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Financial Settings */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <DollarSign className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-800">الإعدادات المالية والعملة</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">رمز العملة المعتمد</label>
              <select
                value={currency}
                onChange={e => setCurrency(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500 font-bold"
              >
                <option value="₪">₪ (شيكل جديد)</option>
                <option value="$">$ (دولار أمريكي)</option>
                <option value="د.أ">د.أ (دينار أردني)</option>
                <option value="ر.س">ر.س (ريال سعودي)</option>
                <option value="ج.م">ج.م (جنيه مصري)</option>
                <option value="د.إ">د.إ (درهم إماراتي)</option>
                <option value="د.ك">د.ك (دينار كويتي)</option>
              </select>
              <span className="text-[11px] text-slate-400 mt-1 block">
                تطبق هذه العملة على كافة الإيصالات والتقارير المالية للمبنى.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الاشتراك الشهري الافتراضي</label>
              <input
                type="number"
                min="0"
                value={defaultSubscription}
                onChange={e => setDefaultSubscription(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500 font-bold"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                القيمة التلقائية عند إضافة وحدة جديدة (يمكن تعديلها لكل وحدة بشكل مستقل).
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Contact and Notifications */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Phone className="w-5 h-5 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-800">بيانات التواصل وإشعارات WhatsApp</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">هاتف الإدارة أو الحارس</label>
              <input
                type="text"
                value={contactPhone}
                onChange={e => setContactPhone(e.target.value)}
                placeholder="+970 599 123 456"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500 text-left font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">رقم WhatsApp لإرسال الإيصالات</label>
              <input
                type="text"
                value={whatsappNumber}
                onChange={e => setWhatsappNumber(e.target.value)}
                placeholder="+970 599 123 456"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500 text-left font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات وتعليمات عامة للمبنى</label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="معلومات إضافية تظهر في تذييل الإيصالات أو للمقيمين..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Backup & Restore */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Database className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-800">النسخ الاحتياطي والاستعادة</h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            احفظ نسخة من كل البيانات (المباني والوحدات والحسابات والدفعات والمصاريف والسجل) في ملف على جهازك.
            استخدمها لاستعادة البيانات إذا مسحت المتصفح أو غيّرت الجهاز.
          </p>
          <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 leading-relaxed">
            تنبيه: الملف يحتوي كلمات مرور الحسابات كنص صريح. احفظه في مكان آمن ولا تشاركه.
          </p>

          {backupMessage && (
            <div
              className={`text-xs rounded-xl p-3 border ${
                backupMessage.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {backupMessage.text}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                downloadBackup();
                setBackupMessage({ type: 'ok', text: 'تم تنزيل النسخة الاحتياطية.' });
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold"
            >
              <Download className="w-4 h-4" />
              تنزيل نسخة احتياطية
            </button>

            <label className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 border border-slate-300 hover:border-slate-400 text-slate-700 rounded-xl text-xs font-bold cursor-pointer">
              <Upload className="w-4 h-4" />
              استعادة من ملف
              <input type="file" accept="application/json,.json" onChange={handleRestoreFile} className="sr-only" />
            </label>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
          >
            <Save className="w-4 h-4" />
            حفظ إعدادات المبنى
          </button>

          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 text-slate-600 hover:text-rose-600 hover:border-rose-300 rounded-xl text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            تحديث البيانات من السيرفر
          </button>
        </div>
      </form>
    </div>
  );
};
