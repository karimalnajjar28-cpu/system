import React, { useState } from 'react';
import { UserSession, Account, Building, Payment } from '../../types';
import { storage } from '../../services/storageService';
import { 
  formatCurrency, 
  calculateAccountBalance, 
  generateAccountMonthlyStatements 
} from '../../services/financialService';
import { ReceiptModal } from '../payments/ReceiptModal';
import { 
  ShieldCheck, 
  Home, 
  Store, 
  CreditCard, 
  CheckCircle2, 
  Clock, 
  Eye, 
  LogOut, 
  Lock,
  Phone,
  MessageCircle,
  Calendar,
  FileText
} from 'lucide-react';
import { BrandMark } from '../brand/BrandMark';

interface ResidentDashboardProps {
  session: UserSession;
  onLogout: () => void;
}

export const ResidentDashboard: React.FC<ResidentDashboardProps> = ({ session, onLogout }) => {
  const buildingId = session.buildingId || storage.getActiveBuildingId();
  const building = storage.getBuildingById(buildingId) || storage.getBuildings()[0];
  const accounts = storage.getAccounts(building.id);
  const payments = storage.getPayments(building.id);
  const currency = building.currency || '₪';

  // Find this specific resident's account
  const account = accounts.find(
    a => a.id === session.accountId || a.username.toLowerCase() === session.username.toLowerCase()
  ) || accounts[0];

  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const [showAllMonths, setShowAllMonths] = useState(false);

  if (!account) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 text-center max-w-sm">
          <p className="text-sm text-slate-600 mb-4">لم يتم العثور على بيانات هذا الحساب.</p>
          <button
            onClick={onLogout}
            className="min-h-[44px] px-6 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }

  // Calculate personal financials
  const balanceInfo = calculateAccountBalance(account, payments);
  const myPayments = payments.filter(p => p.accountId === account.id || p.unitNumber === account.unitNumber);
  const statements = generateAccountMonthlyStatements(account, payments, 2026);

  const isPaid = balanceInfo.outstanding === 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-amber-100 selection:text-amber-900">
      
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark size={30} />
            <div className="min-w-0">
              <span className="font-black text-slate-900 text-xs sm:text-sm block leading-tight truncate">بوابة الساكن · صندوقي</span>
              <span className="text-[10px] text-slate-400 font-medium truncate block">{building.name}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="text-left hidden sm:block">
              <span className="text-xs font-bold text-slate-800 block">{account.name}</span>
              <span className="text-[10px] text-slate-400 font-mono">وحدة {account.unitNumber}</span>
            </div>
            <button
              onClick={onLogout}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 border border-slate-200 hover:border-rose-500 text-slate-400 hover:text-rose-600 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-3 sm:px-6 py-3 sm:py-8 space-y-2.5 sm:space-y-5 pb-6">
        
        {/* Privacy Assurance Note */}
        <p className="text-[10px] sm:text-xs text-slate-400 flex items-center gap-1.5 px-1">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>بياناتك وإيصالاتك خاصة بحسابك فقط.</span>
        </p>

        {/* Member Card: نظيفة بدون تكرار */}
        <div className="resident-card relative overflow-hidden rounded-2xl p-3.5 sm:p-6 text-slate-900">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center shrink-0">
                {account.type === 'shop' ? <Store className="w-4 h-4 sm:w-5 sm:h-5" /> : <Home className="w-4 h-4 sm:w-5 sm:h-5" />}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-xl font-extrabold tracking-tight text-slate-900 truncate">{account.name}</h2>
                <span className="block text-[10px] sm:text-xs text-slate-400 truncate">
                  {account.unitNumber} · الطابق {account.floor === 0 ? 'الأرضي' : account.floor}
                </span>
              </div>
            </div>
            {building.whatsappNumber ? (
              <a
                href={`https://api.whatsapp.com/send?phone=${building.whatsappNumber.replace(/[^0-9]/g, '')}&text=${encodeURIComponent(`مرحباً، أود الاستفسار حول اشتراك وحدة ${account.unitNumber} في ${building.name}.`)}`}
                target="_blank"
                rel="noreferrer"
                className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-stone-950 rounded-xl text-[11px] font-black transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>واتساب</span>
              </a>
            ) : (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap shrink-0 ${
                  isPaid ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                {isPaid ? 'مسدد' : 'متأخرات'}
              </span>
            )}
          </div>
        </div>

        {/* 4 Financial Metric Cards (2x2 compact on mobile) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          <div className="p-2.5 sm:p-4 bg-white rounded-xl border border-slate-200">
            <span className="text-[10px] sm:text-[11px] text-slate-400 block">الاشتراك الشهري</span>
            <div className="text-sm sm:text-lg font-black text-slate-900 tabular-nums mt-0.5">
              {formatCurrency(account.monthlySubscription, currency)}
            </div>
          </div>

          <div className="p-2.5 sm:p-4 bg-white rounded-xl border border-slate-200">
            <span className="text-[10px] sm:text-[11px] text-slate-400 block">المطلوب</span>
            <div className="text-sm sm:text-lg font-black text-slate-900 tabular-nums mt-0.5">
              {formatCurrency(balanceInfo.totalRequired, currency)}
            </div>
          </div>

          <div className="p-2.5 sm:p-4 bg-emerald-50 rounded-xl border border-emerald-200">
            <span className="text-[10px] sm:text-[11px] text-emerald-700 block font-semibold">المدفوع</span>
            <div className="text-sm sm:text-lg font-black text-emerald-800 tabular-nums mt-0.5">
              {formatCurrency(balanceInfo.totalPaid, currency)}
            </div>
          </div>

          <div className={`p-2.5 sm:p-4 rounded-xl border ${isPaid ? 'bg-white border-slate-200' : 'bg-rose-50 border-rose-200'}`}>
            <span className={`text-[10px] sm:text-[11px] block font-semibold ${isPaid ? 'text-slate-400' : 'text-rose-700'}`}>
              المتبقي
            </span>
            <div className={`text-sm sm:text-lg font-black tabular-nums mt-0.5 ${isPaid ? 'text-slate-900' : 'text-rose-600'}`}>
              {formatCurrency(balanceInfo.outstanding, currency)}
            </div>
          </div>
        </div>

        {/* Section: Monthly Statement */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-3 py-2 sm:p-5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs sm:text-base font-bold text-slate-900">كشف الحساب 2026</h2>
            <button
              type="button"
              onClick={() => setShowAllMonths(v => !v)}
              className="md:hidden text-[10px] font-bold text-amber-700 cursor-pointer"
            >
              {showAllMonths ? 'الأشهر الفعّالة فقط' : 'عرض الكل (12)'}
            </button>
          </div>

          {/* Mobile Statement List (active months by default) */}
          <div className="md:hidden divide-y divide-slate-100">
            {(showAllMonths ? statements : statements.filter(s => s.required > 0 || s.paid > 0)).map((st, i) => (
              <div key={i} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-slate-900">{st.month.replace(' 2026', '')}</span>
                <span className="text-[10px] text-slate-400 tabular-nums">
                  {formatCurrency(st.paid, currency)} / {formatCurrency(st.required, currency)}
                </span>
                {st.status === 'مسدد' ? (
                  <span className="text-[10px] font-bold text-emerald-700">✓ مسدد</span>
                ) : (
                  <span className="text-[10px] font-bold text-rose-600">متأخر</span>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Statement Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">الشهر</th>
                  <th className="py-3 px-4">المبلغ المطلوب</th>
                  <th className="py-3 px-4">المبلغ المدفوع</th>
                  <th className="py-3 px-4">المتبقي</th>
                  <th className="py-3 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {statements.map((st, i) => (
                  <tr key={i} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-bold text-slate-800">{st.month}</td>
                    <td className="py-3 px-4 font-semibold text-slate-700">{formatCurrency(st.required, currency)}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">{formatCurrency(st.paid, currency)}</td>
                    <td className="py-3 px-4 font-bold">
                      {st.outstanding > 0 ? (
                        <span className="text-rose-600">{formatCurrency(st.outstanding, currency)}</span>
                      ) : (
                        <span className="text-slate-400">0 {currency}</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {st.status === 'مسدد' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3 h-3" />
                          مسدد
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                          <Clock className="w-3 h-3" />
                          متأخر
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section: Payment History & Receipts */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">سجل إيصالات الدفع الصادرة لك</h2>
              <p className="text-xs text-slate-500">إثباتات السداد الرسمية الصادرة من إدارة الصندوق</p>
            </div>
          </div>

          {/* Mobile Payment Cards */}
          <div className="md:hidden p-2.5 space-y-2">
            {myPayments.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">لا توجد دفعات مسجلة بعد.</p>
            ) : (
              myPayments.map(p => (
                <div key={p.id} className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/70 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-[11px] text-amber-800">{p.receiptNumber}</span>
                      <span className="text-[10px] text-slate-400 tabular-nums">· {p.paymentDate}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[11px] font-bold text-slate-700">شهر {p.month}</span>
                      <span className="text-xs font-black text-emerald-700 tabular-nums">
                        {formatCurrency(p.amount, currency)}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedReceipt(p)}
                    className="min-h-[38px] px-2.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>الإيصال</span>
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Desktop Payment Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">رقم الإيصال</th>
                  <th className="py-3 px-4">عن شهر</th>
                  <th className="py-3 px-4">المبلغ المستلم</th>
                  <th className="py-3 px-4">طريقة الدفع</th>
                  <th className="py-3 px-4">تاريخ السند</th>
                  <th className="py-3 px-4 text-center">الإيصال</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      لا توجد دفعات مسجلة بعد لهذا الحساب.
                    </td>
                  </tr>
                ) : (
                  myPayments.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono font-bold text-amber-700">{p.receiptNumber}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{p.month}</td>
                      <td className="py-3 px-4 font-black text-slate-900">{formatCurrency(p.amount, currency)}</td>
                      <td className="py-3 px-4">
                        <span className="text-[11px] bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                          {p.paymentMethod === 'cash' ? 'نقداً' : p.paymentMethod === 'bank_transfer' ? 'تحويل بنكي' : 'إلكتروني'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-mono">{p.paymentDate}</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setSelectedReceipt(p)}
                          className="min-h-[34px] px-2.5 py-1 text-slate-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition-colors font-semibold text-[11px] inline-flex items-center gap-1 border border-slate-200 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>عرض الإيصال</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Receipt Modal */}
      {selectedReceipt && (
        <ReceiptModal
          payment={selectedReceipt}
          building={building}
          isOpen={!!selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
};
