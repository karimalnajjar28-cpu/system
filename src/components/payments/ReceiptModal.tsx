import React, { useState } from 'react';
import { Payment, Building } from '../../types';
import { formatCurrency, numberToArabicWords } from '../../services/financialService';
import {
  buildReceiptWhatsAppLink,
  downloadReceiptPng,
  shareReceiptPng,
} from '../../services/receiptImageService';
import {
  X,
  Printer,
  MessageCircle,
  Download,
  Share2,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { subscriptionService } from '../../services/subscriptionService';

interface ReceiptModalProps {
  payment: Payment;
  building: Building;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  payment,
  building,
  isOpen,
  onClose,
}) => {
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [sharingPng, setSharingPng] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const includeLogo = Boolean(building.logo && subscriptionService.entitlements().receiptLogo);
  const currency = building.currency || '₪';
  const amountWords = numberToArabicWords(
    payment.amount,
    currency === '₪' ? 'شيكل' : currency === '$' ? 'دولار' : currency === 'د.أ' ? 'دينار' : 'ريال'
  );

  const paymentMethodLabel =
    {
      cash: 'نقداً',
      bank_transfer: 'تحويل بنكي',
      electronic: 'دفع إلكتروني',
      other: 'أخرى',
    }[payment.paymentMethod] || 'نقداً';

  const waLink = buildReceiptWhatsAppLink(payment, building);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadImage = async () => {
    setDownloadingPng(true);
    try {
      await downloadReceiptPng(payment, building, includeLogo);
      showTempNotice('تم حفظ صورة الوصل (PNG) بدقة كاملة على جهازك.');
    } catch {
      showTempNotice('تعذّر تجهيز صورة الوصل حالياً. جرّب الطباعة أو إعادة المحاولة.');
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleShareImage = async () => {
    setSharingPng(true);
    try {
      const outcome = await shareReceiptPng(payment, building, includeLogo);
      if (outcome === 'downloaded') {
        showTempNotice('تم تحميل صورة الوصل (PNG) — أرفقها مباشرة في محادثة واتساب.');
      }
    } catch {
      showTempNotice('تعذّرت مشاركة الصورة حالياً.');
    } finally {
      setSharingPng(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-[#E2E8F0] w-full max-w-lg max-h-[95vh] flex flex-col overflow-hidden">
        {/* Header Actions */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] no-print shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[#0F172A] text-sm">إيصال قبض مالي</span>
            <span className="text-[11px] bg-[#DCFCE7] text-[#166534] px-2.5 py-0.5 rounded-full font-bold">
              معتمد ومسدد
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 rounded-lg transition-colors cursor-pointer"
              title="طباعة الإيصال"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center p-2 text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Content */}
        <div className="p-5 sm:p-7 space-y-5 bg-white overflow-y-auto flex-1" id="printable-receipt">
          {/* Gradient Header Card */}
          <div className="rounded-2xl bg-gradient-to-l from-[#2563EB] to-[#0D9488] p-5 text-white flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              {includeLogo && building.logo && (
                <img
                  src={building.logo}
                  alt=""
                  className="w-12 h-12 object-contain rounded-xl bg-white p-1 shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="text-[11px] text-white/80 font-semibold">سند قبض مالي معتمد</div>
                <h2 className="text-lg font-extrabold truncate">{building.name}</h2>
                {building.address && (
                  <p className="text-[11px] text-white/80 mt-0.5 truncate">{building.address}</p>
                )}
              </div>
            </div>
            <div className="text-center bg-white/15 border border-white/30 rounded-xl px-3 py-2 shrink-0">
              <div className="text-[10px] text-white/80 font-semibold">رقم الإيصال</div>
              <div className="text-sm font-extrabold tabular-nums" dir="ltr">
                {payment.receiptNumber}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span className="tabular-nums">
              تاريخ الدفع: <bdi dir="ltr">{payment.paymentDate}</bdi>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534] font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              مدفوع ومعتمد
            </span>
          </div>

          {/* Amount Badge */}
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs text-[#1D4ED8] block mb-0.5 font-bold">المبلغ المستلم</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
                {formatCurrency(payment.amount, currency)}
              </div>
            </div>
            <div className="sm:text-left max-w-xs">
              <span className="text-[11px] text-[#64748B] block mb-0.5">المبلغ كتابةً</span>
              <span className="text-xs font-bold text-[#334155] leading-relaxed">{amountWords}</span>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
            <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
              <span className="text-[11px] text-[#64748B] block mb-1">المستفيد / الساكن</span>
              <span className="font-bold text-[#0F172A]">{payment.residentName}</span>
            </div>
            <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
              <span className="text-[11px] text-[#64748B] block mb-1">الوحدة / الشقة</span>
              <span className="font-bold text-[#0F172A]">{payment.unitNumber}</span>
            </div>
            <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
              <span className="text-[11px] text-[#64748B] block mb-1">عن شهر / فترة</span>
              <span className="font-bold text-[#0F172A]">{payment.month}</span>
            </div>
            <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
              <span className="text-[11px] text-[#64748B] block mb-1">طريقة الدفع</span>
              <span className="font-bold text-[#0F172A]">{paymentMethodLabel}</span>
            </div>
          </div>

          {payment.notes && (
            <div className="text-xs bg-[#F8FAFC] p-3 rounded-xl border border-[#E2E8F0] text-[#475569]">
              <span className="font-bold text-[#0F172A] ml-1">ملاحظات:</span>
              {payment.notes}
            </div>
          )}

          {/* Signatures */}
          <div className="pt-5 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#475569]">
            <div>
              <span className="block text-[#64748B] mb-4">توقيع المستلم / أمين الصندوق</span>
              <span className="font-extrabold text-[#0F172A]">إدارة الصندوق</span>
              {building.contactPhone && (
                <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums" dir="ltr">
                  {building.contactPhone}
                </div>
              )}
            </div>
            <div className="w-16 h-16 rounded-full border-2 border-dashed border-[#0D9488]/60 flex flex-col items-center justify-center text-[10px] text-[#0D9488] font-extrabold rotate-[-12deg] shrink-0">
              <span>معتمد</span>
              <span>ومسدّد</span>
            </div>
          </div>

          <div className="text-[11px] text-center text-[#94A3B8] pt-2 border-t border-[#F1F5F9]">
            تم إصدار هذا الإيصال إلكترونياً عبر منصة صندوقي لإدارة العمارات وصناديق المباني
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-2.5 no-print shrink-0">
          {notice && (
            <div className="px-3 py-2 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-xs font-bold text-[#166534] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={downloadingPng}
              onClick={() => void handleDownloadImage()}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              {downloadingPng ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>تحميل صورة الوصل (PNG)</span>
            </button>

            <button
              type="button"
              disabled={sharingPng}
              onClick={() => void handleShareImage()}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              {sharingPng ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
              <span>مشاركة الصورة</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-[#F0FDFA] text-[#0D9488] border border-[#99F6E4] rounded-xl text-xs font-bold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرسال نص عبر واتساب</span>
            </a>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
