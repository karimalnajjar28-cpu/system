import React from 'react';
import { Payment, Building } from '../../types';
import { formatCurrency, numberToArabicWords } from '../../services/financialService';
import { X, Printer, Share2, CheckCircle2 } from 'lucide-react';
import { subscriptionService } from '../../services/subscriptionService';

interface ReceiptModalProps {
  payment: Payment;
  building: Building;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ payment, building, isOpen, onClose }) => {
  if (!isOpen) return null;

  const currency = building.currency || '₪';
  const amountWords = numberToArabicWords(
    payment.amount,
    currency === '₪' ? 'شيكل' : currency === '$' ? 'دولار' : currency === 'د.أ' ? 'دينار' : 'ريال'
  );

  const paymentMethodLabel = {
    cash: 'نقداً',
    bank_transfer: 'تحويل بنكي',
    electronic: 'دفع إلكتروني',
    other: 'أخرى',
  }[payment.paymentMethod] || 'نقداً';

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = () => {
    const text = `*إيصال قبض مالي - ${building.name}*
رقم الإيصال: ${payment.receiptNumber}
الساكن / المستفيد: ${payment.residentName} (${payment.unitNumber})
عن شهر: ${payment.month}
المبلغ المدفوع: ${formatCurrency(payment.amount, currency)}
طريقة الدفع: ${paymentMethodLabel}
التاريخ: ${payment.paymentDate}
ملاحظات: ${payment.notes || 'لا يوجد'}

نشكركم على التزامكم بتسديد اشتراك الصندوق في موعده.
صندوقي - منصة إدارة أموال المباني`;

    const encoded = encodeURIComponent(text);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[95vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header Actions */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50 no-print shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800 text-sm">إيصال قبض مالي</span>
            <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md font-medium">
              معتمد ومسدد
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handlePrint}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              title="طباعة الإيصال"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Content */}
        <div className="p-5 sm:p-8 space-y-5 bg-white overflow-y-auto flex-1" id="printable-receipt">
          {/* Header */}
          <div className="border-b-2 border-slate-800 pb-4 flex items-start justify-between">
            <div className="flex items-start gap-3">
              {building.logo && subscriptionService.entitlements().receiptLogo && (
                <img src={building.logo} alt="" className="w-12 h-12 object-contain rounded-lg border border-slate-200 bg-white shrink-0" />
              )}
              <div>
              <h2 className="text-xl font-bold text-slate-900">{building.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{building.address}</p>
              <p className="text-xs text-slate-500">هاتف الإدارة: {building.contactPhone || 'غير محدد'}</p>
              </div>
            </div>
            <div className="text-left">
              <span className="text-xs uppercase tracking-wider text-slate-400 font-mono">سند قبض رقم</span>
              <div className="text-base font-black text-amber-600 font-mono">{payment.receiptNumber}</div>
              <div className="text-xs text-slate-500 mt-1">{payment.paymentDate}</div>
            </div>
          </div>

          {/* Amount Badge */}
          <div className="bg-amber-50/80 border border-amber-200/60 rounded-xl p-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-amber-800 block mb-0.5 font-medium">المبلغ المستلم</span>
              <div className="text-2xl font-black text-slate-900 tracking-tight">
                {formatCurrency(payment.amount, currency)}
              </div>
            </div>
            <div className="text-left max-w-xs">
              <span className="text-xs text-slate-500 block mb-0.5">المبلغ كتابةً</span>
              <span className="text-xs font-semibold text-slate-700 leading-relaxed">{amountWords}</span>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-xs text-slate-400 block mb-1">المستفيد / الساكن</span>
              <span className="font-bold text-slate-800">{payment.residentName}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-xs text-slate-400 block mb-1">الوحدة / الشقة</span>
              <span className="font-bold text-slate-800">{payment.unitNumber}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-xs text-slate-400 block mb-1">عن شهر / فترة</span>
              <span className="font-bold text-slate-800">{payment.month}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-xs text-slate-400 block mb-1">طريقة الدفع</span>
              <span className="font-bold text-slate-800">{paymentMethodLabel}</span>
            </div>
          </div>

          {payment.notes && (
            <div className="text-xs bg-slate-50 p-3 rounded-lg border border-slate-100 text-slate-600">
              <span className="font-semibold text-slate-700 ml-1">ملاحظات:</span>
              {payment.notes}
            </div>
          )}

          {/* Signatures */}
          <div className="pt-6 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <div className="text-center">
              <span className="block text-slate-400 mb-6">توقيع المستلم / أمين الصندوق</span>
              <span className="font-bold text-slate-800 border-b border-dotted border-slate-400 pb-1 px-4">
                إدارة الصندوق
              </span>
            </div>
            <div className="text-center">
              <span className="block text-slate-400 mb-6">ختم الصندوق المعتمد</span>
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-500/40 flex items-center justify-center mx-auto text-[10px] text-amber-700 font-bold rotate-[-12deg]">
                معتمد
              </div>
            </div>
          </div>

          <div className="text-[11px] text-center text-slate-400 pt-2 border-t border-slate-100">
            تم إصدار هذا الإيصال إلكترونياً عبر منصة "صندوقي" لإدارة أموال المباني
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 no-print">
          <button
            onClick={handleShareWhatsApp}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs"
          >
            <Share2 className="w-4 h-4" />
            إرسال الإيصال عبر WhatsApp
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition-colors shadow-xs"
          >
            <Printer className="w-4 h-4" />
            طباعة
          </button>
        </div>
      </div>
    </div>
  );
};
