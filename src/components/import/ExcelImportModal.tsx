import React, { useState, useRef } from 'react';
import { ExcelImportSummary, Account, Payment, Expense, Building, Unit } from '../../types';
import { parseExcelFile } from '../../services/excelService';
import { storage } from '../../services/storageService';
import { generateReceiptNumber } from '../../services/financialService';
import { 
  UploadCloud, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  Layers, 
  Users, 
  CreditCard, 
  ReceiptText,
  AlertCircle
} from 'lucide-react';

interface ExcelImportModalProps {
  building: Building;
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  building,
  isOpen,
  onClose,
  onImportSuccess,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [summary, setSummary] = useState<ExcelImportSummary | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'valid' | 'invalid' | 'duplicates'>('all');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setFile(selected);
    setIsProcessing(true);
    setImportStatus('جارٍ فحص ومعالجة ملف Excel...');

    try {
      const existingAccounts = storage.getAccounts(building.id);
      const existingPayments = storage.getPayments(building.id);
      const existingExpenses = storage.getExpenses(building.id);

      const parsedSummary = await parseExcelFile(
        selected,
        existingAccounts,
        existingPayments,
        existingExpenses
      );

      setSummary(parsedSummary);
    } catch (err: any) {
      console.error('Failed to parse Excel file', err);
      alert('حدث خطأ أثناء قراءة الملف. يرجى التأكد من أن الملف بصيغة XLSX أو XLS أو CSV صالحة.');
    } finally {
      setIsProcessing(false);
      setImportStatus(null);
    }
  };

  const handleConfirmImport = () => {
    if (!summary) return;

    const existingAccounts = storage.getAccounts(building.id);
    const existingPayments = storage.getPayments(building.id);
    const existingUnits = storage.getUnits(building.id);

    let addedAccounts = 0;
    let updatedAccounts = 0;
    let addedPayments = 0;
    let addedExpenses = 0;

    // Filter valid items only
    const validRows = summary.items.filter(item => item.isValid);

    validRows.forEach(item => {
      const data = item.data;

      if (item.type === 'account') {
        const existingAcc = existingAccounts.find(
          a => a.unitNumber.toLowerCase() === String(data.unitNumber).toLowerCase() ||
               (data.username && a.username.toLowerCase() === String(data.username).toLowerCase())
        );

        // Find or create Unit
        let unit = existingUnits.find(u => u.unitNumber.toLowerCase() === String(data.unitNumber).toLowerCase());
        if (!unit) {
          unit = {
            id: 'u-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
            buildingId: building.id,
            unitNumber: data.unitNumber,
            floor: Number(data.floor) || 1,
            type: data.type || 'apartment',
            status: 'occupied',
            monthlySubscription: Number(data.monthlySubscription) || building.defaultSubscription,
            residentName: data.name,
          };
          storage.saveUnit(unit);
        }

        const accountToSave: Account = {
          id: existingAcc ? existingAcc.id : 'acc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
          buildingId: building.id,
          unitId: unit.id,
          unitNumber: data.unitNumber,
          floor: Number(data.floor) || 1,
          name: data.name,
          type: data.type || 'apartment',
          username: data.username || data.unitNumber.toLowerCase().replace(/[^a-z0-9]/g, '') || `user_${Date.now()}`,
          phone: data.phone || '',
          monthlySubscription: Number(data.monthlySubscription) || building.defaultSubscription,
          joinedDate: data.joinedDate || new Date().toISOString().split('T')[0],
          notes: data.notes || '',
        };

        storage.saveAccount(accountToSave);
        if (existingAcc) {
          updatedAccounts++;
        } else {
          addedAccounts++;
        }

      } else if (item.type === 'payment') {
        // Find matching account or create fallback
        const matchingAccount = existingAccounts.find(
          a => a.unitNumber.toLowerCase() === String(data.unitNumber).toLowerCase() ||
               a.name.toLowerCase().includes(String(data.residentName).toLowerCase())
        );

        const newPayment: Payment = {
          id: 'pay-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
          buildingId: building.id,
          unitId: matchingAccount ? matchingAccount.unitId : 'u-fallback',
          accountId: matchingAccount ? matchingAccount.id : 'acc-fallback',
          residentName: data.residentName || matchingAccount?.name || data.unitNumber,
          unitNumber: data.unitNumber || matchingAccount?.unitNumber || 'غير محدد',
          month: data.month,
          amount: Number(data.amount) || 0,
          paymentDate: data.paymentDate || new Date().toISOString().split('T')[0],
          paymentMethod: (data.paymentMethod as any) || 'cash',
          receiptNumber: generateReceiptNumber(existingPayments.length + addedPayments + 1),
          notes: 'مستورد من إكسل',
          createdAt: new Date().toISOString(),
        };

        storage.savePayment(newPayment);
        addedPayments++;

      } else if (item.type === 'expense') {
        const newExpense: Expense = {
          id: 'exp-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
          buildingId: building.id,
          description: data.description,
          amount: Number(data.amount) || 0,
          date: data.date || new Date().toISOString().split('T')[0],
          category: data.category || 'other',
          receiptNumber: data.receiptNumber || `IMP-${Date.now().toString().slice(-4)}`,
          notes: data.notes || 'مستورد من إكسل',
          createdAt: new Date().toISOString(),
        };

        storage.saveExpense(newExpense);
        addedExpenses++;
      }
    });

    storage.logActivity({
      buildingId: building.id,
      type: 'import',
      user: 'مدير الصندوق',
      description: `استيراد ملف إكسل (${summary.fileName}): ${addedAccounts} حساب جديد، ${updatedAccounts} حساب محدث، ${addedPayments} دفعة، ${addedExpenses} مصروف.`,
    });

    alert(`تم استيراد البيانات بنجاح!\n- حسابات مضافة: ${addedAccounts}\n- حسابات محدثة: ${updatedAccounts}\n- دفعات مضافة: ${addedPayments}\n- مصاريف مضافة: ${addedExpenses}`);

    onImportSuccess();
    onClose();
  };

  const filteredRows = summary?.items.filter(row => {
    if (activeTab === 'valid') return row.isValid;
    if (activeTab === 'invalid') return !row.isValid;
    if (activeTab === 'duplicates') return row.isDuplicate;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-700">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">استيراد بيانات من Excel</h2>
              <p className="text-xs text-slate-500">
                المبنى المستهدف: <span className="font-semibold text-slate-700">{building.name}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* File Picker Zone */}
          {!summary ? (
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-amber-500 bg-slate-50 hover:bg-amber-50/20 rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center space-y-3"
              >
                <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shadow-xs">
                  <UploadCloud className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">اختر أو اسحب ملف Excel هنا</h3>
                  <p className="text-xs text-slate-500 mt-1">يدعم ملفات: .xlsx و .xls و .csv (ورقة واحدة أو أوراق متعددة)</p>
                </div>
                <button
                  type="button"
                  className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors"
                >
                  تصفح الملفات من جهازك
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {/* Supported Columns Guide */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-2">
                <span className="font-bold text-slate-800 block text-sm">
                  التعرف التلقائي الذكي على الأعمدة (عربي وإنجليزي):
                </span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <span className="font-bold text-blue-700 block mb-1">بيانات الحسابات / السكان</span>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      الاسم، رقم الوحدة، الطابق، الاشتراك الشهري، الهاتف، اسم المستخدم
                    </p>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <span className="font-bold text-emerald-700 block mb-1">دفعات الاشتراكات</span>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      اسم الساكن أو الوحدة، الشهر، المبلغ، التاريخ، طريقة الدفع
                    </p>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-slate-200">
                    <span className="font-bold text-amber-700 block mb-1">سجل المصاريف</span>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      الوصف، المبلغ، التاريخ، التصنيف، الملاحظات
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* File Info Bar */}
              <div className="bg-slate-100 p-4 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="w-5 h-5 text-amber-600" />
                  <div>
                    <span className="font-bold text-slate-800 text-sm block">{summary.fileName}</span>
                    <span className="text-xs text-slate-500">
                      عدد الأوراق: {summary.sheetsCount} ({summary.sheetNames.join(', ')}) · إجمالي الصفوف: {summary.totalRows}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSummary(null);
                    setFile(null);
                  }}
                  className="text-xs text-slate-600 hover:text-red-600 underline font-medium"
                >
                  اختيار ملف آخر
                </button>
              </div>

              {/* Detection Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 bg-blue-50 border border-blue-200/70 rounded-xl">
                  <span className="text-xs text-blue-700 block font-medium">حسابات مكتشفة</span>
                  <span className="text-xl font-bold text-blue-900">{summary.detectedAccounts}</span>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200/70 rounded-xl">
                  <span className="text-xs text-emerald-700 block font-medium">دفعات مكتشفة</span>
                  <span className="text-xl font-bold text-emerald-900">{summary.detectedPayments}</span>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200/70 rounded-xl">
                  <span className="text-xs text-amber-700 block font-medium">مصاريف مكتشفة</span>
                  <span className="text-xl font-bold text-amber-900">{summary.detectedExpenses}</span>
                </div>
                <div className="p-3 bg-rose-50 border border-rose-200/70 rounded-xl">
                  <span className="text-xs text-rose-700 block font-medium">صفوف غير صالحة / أخطاء</span>
                  <span className="text-xl font-bold text-rose-900">{summary.invalidRowsCount}</span>
                </div>
              </div>

              {/* Deduplication & Warning Note */}
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-800">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">سياسة منع التكرار الذكي:</span>
                  <p className="mt-0.5 leading-relaxed text-amber-900/80">
                    إذا كان الحساب أو الساكن موجوداً بالفعل فسيتم <span className="font-bold">تحديث بياناته</span> دون إنشاء حساب مكرر. الدفعات والمصاريف المتطابقة تماماً سيتم تجاهلها لتجنب مضاعفة الحسابات المالية. لن يتم حفظ أي بيانات حتى تضغط "تأكيد وإضافة البيانات".
                  </p>
                </div>
              </div>

              {/* Tabs for rows review */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-semibold">
                  <button
                    onClick={() => setActiveTab('all')}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      activeTab === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    كل الصفوف ({summary.totalRows})
                  </button>
                  <button
                    onClick={() => setActiveTab('valid')}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      activeTab === 'valid' ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    صالحة للإضافة ({summary.validRowsCount})
                  </button>
                  <button
                    onClick={() => setActiveTab('invalid')}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      activeTab === 'invalid' ? 'bg-rose-700 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    صفوف بها أخطاء ({summary.invalidRowsCount})
                  </button>
                </div>

                {/* Table of Rows */}
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 font-bold sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">الورقة / الصف</th>
                        <th className="py-2.5 px-3">النوع المكتشف</th>
                        <th className="py-2.5 px-3">البيانات المستخرجة</th>
                        <th className="py-2.5 px-3">الحالة والتحقق</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRows?.slice(0, 100).map(row => (
                        <tr key={row.id} className={!row.isValid ? 'bg-rose-50/40' : 'hover:bg-slate-50'}>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {row.sheetName} #{row.rowNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              row.type === 'account' ? 'bg-blue-100 text-blue-800' :
                              row.type === 'payment' ? 'bg-emerald-100 text-emerald-800' :
                              row.type === 'expense' ? 'bg-amber-100 text-amber-800' :
                              'bg-slate-200 text-slate-700'
                            }`}>
                              {row.type === 'account' ? 'حساب' : row.type === 'payment' ? 'دفعة' : row.type === 'expense' ? 'مصروف' : 'غير معروف'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 max-w-xs truncate">
                            {row.type === 'account' && `${row.data.name || 'مجهول'} (${row.data.unitNumber || 'بدون وحدة'}) - اشتراك: ${row.data.monthlySubscription || 0}`}
                            {row.type === 'payment' && `${row.data.residentName || row.data.unitNumber || 'ساكن'} - شهر ${row.data.month} - مبلغ: ${row.data.amount}`}
                            {row.type === 'expense' && `${row.data.description} - مبلغ: ${row.data.amount} (${row.data.category})`}
                            {row.type === 'unknown' && 'لم يتم التعرف على الأعمدة'}
                          </td>
                          <td className="py-2.5 px-3">
                            {row.isValid ? (
                              <span className="text-emerald-700 flex items-center gap-1 font-semibold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {row.isDuplicate ? 'تحديث تلقائي' : 'صالح للإضافة'}
                              </span>
                            ) : (
                              <span className="text-rose-700 flex items-center gap-1 text-[11px] font-medium" title={row.errorMessages.join(', ')}>
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                {row.errorMessages[0]}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 border border-slate-300 hover:bg-slate-200/60 rounded-xl text-xs font-bold text-slate-700 transition-colors"
          >
            إلغاء
          </button>
          {summary && (
            <button
              onClick={handleConfirmImport}
              disabled={summary.validRowsCount === 0}
              className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              تأكيد وإضافة البيانات ({summary.validRowsCount} صف صالح)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
