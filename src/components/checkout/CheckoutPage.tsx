import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  Landmark,
  Smartphone,
  Lock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Check,
} from 'lucide-react';
import {
  getPlan,
  priceFor,
  annualTotal,
  annualSavings,
  savingsPercent,
  BillingCycle,
  Plan,
} from '../../data/plans';
import { subscriptionService } from '../../services/subscriptionService';
import { trackEvent } from '../../services/analyticsService';
import { BrandMark } from '../brand/BrandMark';

interface CheckoutPageProps {
  planId: string;
  cycle: BillingCycle;
  onBack: () => void;
  onOpenLogin: () => void;
}

type PayMethod = 'card' | 'bank' | 'wallet';

const onlyDigits = (v: string) => v.replace(/\D/g, '');
const formatCard = (v: string) => onlyDigits(v).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
const formatExpiry = (v: string) => {
  const d = onlyDigits(v).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

const validExpiry = (v: string) => {
  const m = /^(\d{2})\/(\d{2})$/.exec(v);
  if (!m) return false;
  const month = Number(m[1]);
  if (month < 1 || month > 12) return false;
  const endOfMonth = new Date(2000 + Number(m[2]), month, 0, 23, 59, 59);
  return endOfMonth >= new Date();
};

const inputCls =
  'w-full min-h-[44px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors';
const labelCls = 'block text-xs font-bold text-[#334155] mb-1.5';

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  planId,
  cycle,
  onBack,
  onOpenLogin,
}) => {
  const plan = getPlan(planId) as Plan | undefined;

  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(cycle);
  const [method, setMethod] = useState<PayMethod>('card');
  const [buildingName, setBuildingName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [walletPhone, setWalletPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);

  const trackedStartKey = useRef<string | null>(null);

  useEffect(() => {
    setSelectedCycle(cycle);
  }, [cycle]);

  useEffect(() => {
    if (!plan) return;
    const key = `${plan.id}:${cycle}`;
    if (trackedStartKey.current === key) return;
    trackedStartKey.current = key;
    trackEvent('checkout_started', { planId: plan.id, cycle });
  }, [plan, cycle]);

  const total = useMemo(() => {
    if (!plan) return 0;
    return selectedCycle === 'yearly' ? annualTotal(plan) : plan.monthly;
  }, [plan, selectedCycle]);

  const saveAmt = useMemo(() => (plan ? annualSavings(plan) : 0), [plan]);
  const savePct = useMemo(() => (plan ? savingsPercent(plan) : 0), [plan]);

  if (!plan) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm text-[#475569]">الباقة المختارة غير موجودة.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold cursor-pointer"
        >
          العودة إلى الأسعار
        </button>
      </div>
    );
  }

  const handleCycleSwitch = (nextCycle: BillingCycle) => {
    setSelectedCycle(nextCycle);
    trackEvent('checkout_cycle_changed', { planId: plan.id, cycle: nextCycle });
  };

  const handleMethodSelect = (nextMethod: PayMethod) => {
    setMethod(nextMethod);
    setError(null);
    trackEvent('checkout_payment_method_selected', { planId: plan.id, method: nextMethod });
  };

  const validate = (): { field: string; message: string } | null => {
    if (!buildingName.trim()) return { field: 'buildingName', message: 'أدخل اسم المبنى أو المجمع.' };
    if (!fullName.trim()) return { field: 'fullName', message: 'أدخل اسمك الكامل.' };
    if (onlyDigits(phone).length < 9) return { field: 'phone', message: 'أدخل رقم هاتف صحيحاً (9 أرقام على الأقل).' };
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return { field: 'email', message: 'أدخل بريداً إلكترونياً صحيحاً.' };
    if (method === 'card') {
      if (onlyDigits(cardNumber).length !== 16) return { field: 'cardNumber', message: 'رقم البطاقة يجب أن يتكون من 16 رقماً.' };
      if (!validExpiry(expiry)) return { field: 'expiry', message: 'تاريخ انتهاء البطاقة غير صالح.' };
      if (onlyDigits(cvc).length < 3) return { field: 'cvc', message: 'رمز CVC غير صحيح.' };
    }
    if (method === 'wallet' && onlyDigits(walletPhone).length < 9) {
      return { field: 'walletPhone', message: 'أدخل رقم المحفظة الإلكترونية.' };
    }
    return null;
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    const issue = validate();
    if (issue) {
      setError(issue.message);
      trackEvent('checkout_validation_error', { planId: plan.id, field: issue.field, method });
      return;
    }
    setError(null);
    setProcessing(true);
    setTimeout(() => {
      setProcessing(false);
      const newOrderId = `SND-${Date.now().toString(36).toUpperCase().slice(-8)}`;
      subscriptionService.activate(plan.id, selectedCycle, newOrderId);
      trackEvent('checkout_completed', {
        planId: plan.id,
        cycle: selectedCycle,
        method,
        total,
      });
      setOrderId(newOrderId);
    }, 900);
  };

  if (orderId) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-6 sm:p-8 text-center anim-fade-in">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#DCFCE7] flex items-center justify-center mb-4">
            <CheckCircle2 className="w-7 h-7 text-[#166534]" />
          </div>
          <h1 className="text-xl font-extrabold text-[#0F172A]">تم تسجيل طلبك التجريبي</h1>
          <p className="text-xs text-[#64748B] mt-2 leading-relaxed">
            باقة {plan.title} ({selectedCycle === 'yearly' ? 'سنوي' : 'شهري'})
          </p>
          <div className="mt-3 inline-block font-mono text-sm font-bold text-[#2563EB] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-3 py-1.5">
            {orderId}
          </div>
          <p className="text-xs text-[#64748B] mt-4 leading-relaxed">
            لم يتم خصم أي مبلغ حقيقي. تم تفعيل الصلاحية محلياً للمعاينة باسم بريدك: {email}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={onOpenLogin}
              className="w-full min-h-[46px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold rounded-xl text-sm transition-colors cursor-pointer"
            >
              الدخول إلى حسابي
            </button>
            <button
              type="button"
              onClick={onBack}
              className="w-full min-h-[42px] text-xs font-bold text-[#64748B] hover:text-[#2563EB] cursor-pointer"
            >
              العودة إلى الصفحة الرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  const methods = [
    { id: 'card' as const, label: 'بطاقة بنكية', Icon: CreditCard },
    { id: 'bank' as const, label: 'تحويل بنكي', Icon: Landmark },
    { id: 'wallet' as const, label: 'محفظة', Icon: Smartphone },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#475569] hover:text-[#2563EB] transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى الأسعار</span>
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <BrandMark size={26} />
            <span className="text-xs font-bold text-[#475569] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>حجز اشتراك تجريبي</span>
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <form
          onSubmit={handlePay}
          noValidate
          className="lg:col-span-7 bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-7 space-y-6 anim-fade-in"
        >
          <div className="pb-4 border-b border-[#F1F5F9]">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">إتمام طلب الاشتراك</h1>
            <p className="text-xs text-[#64748B] mt-1">
              هذه الخطوة لا تخصم أي مبلغ حقيقي حالياً؛ يمكنك اختيار طريقة الدفع المفضلة للمعاينة.
            </p>
          </div>

          <section className="space-y-4">
            <h2 className="text-sm font-extrabold text-[#0F172A]">بيانات المبنى والمسؤول</h2>

            <div>
              <label htmlFor="checkout-building" className={labelCls}>
                اسم المبنى أو المجمع
              </label>
              <input
                id="checkout-building"
                className={inputCls}
                placeholder="مثال: برج الياسمين السكني"
                autoComplete="organization"
                value={buildingName}
                onChange={e => setBuildingName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="checkout-fullname" className={labelCls}>
                  الاسم الكامل
                </label>
                <input
                  id="checkout-fullname"
                  className={inputCls}
                  placeholder="الاسم الثلاثي"
                  autoComplete="name"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="checkout-phone" className={labelCls}>
                  رقم الهاتف (واتساب)
                </label>
                <input
                  id="checkout-phone"
                  className={`${inputCls} text-left font-mono`}
                  dir="ltr"
                  placeholder="059xxxxxxx"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="checkout-email" className={labelCls}>
                البريد الإلكتروني
              </label>
              <input
                id="checkout-email"
                className={`${inputCls} text-left font-mono`}
                dir="ltr"
                placeholder="name@example.com"
                type="email"
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>
          </section>

          <section className="space-y-3.5 pt-4 border-t border-[#F1F5F9]">
            <h2 className="text-sm font-extrabold text-[#0F172A]">طريقة الدفع المفضّلة</h2>
            <div className="grid grid-cols-3 gap-2.5">
              {methods.map(({ id, label, Icon }) => {
                const active = method === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleMethodSelect(id)}
                    className={`min-h-[62px] rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {method === 'card' && (
              <div className="space-y-3 pt-1">
                <div>
                  <label htmlFor="checkout-card" className={labelCls}>
                    رقم البطاقة (تجريبي — لا يُرسل لأي جهة)
                  </label>
                  <input
                    id="checkout-card"
                    className={`${inputCls} text-left font-mono tracking-wider`}
                    dir="ltr"
                    placeholder="0000 0000 0000 0000"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    value={cardNumber}
                    onChange={e => setCardNumber(formatCard(e.target.value))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="checkout-expiry" className={labelCls}>
                      تاريخ الانتهاء
                    </label>
                    <input
                      id="checkout-expiry"
                      className={`${inputCls} text-left font-mono`}
                      dir="ltr"
                      placeholder="MM/YY"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      value={expiry}
                      onChange={e => setExpiry(formatExpiry(e.target.value))}
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-cvc" className={labelCls}>
                      رمز CVC
                    </label>
                    <input
                      id="checkout-cvc"
                      className={`${inputCls} text-left font-mono`}
                      dir="ltr"
                      placeholder="123"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      maxLength={4}
                      value={cvc}
                      onChange={e => setCvc(onlyDigits(e.target.value).slice(0, 4))}
                    />
                  </div>
                </div>
              </div>
            )}

            {method === 'bank' && (
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] leading-relaxed">
                عند اعتماد البوابة الرسمية، ستظهر هنا تفاصيل الحساب البنكي لإرسال الحوالة باسم المبنى كمرجع وتفعيل الاشتراك فور التأكيد.
              </div>
            )}

            {method === 'wallet' && (
              <div className="pt-1">
                <label htmlFor="checkout-wallet" className={labelCls}>
                  رقم المحفظة الإلكترونية
                </label>
                <input
                  id="checkout-wallet"
                  className={`${inputCls} text-left font-mono`}
                  dir="ltr"
                  placeholder="059xxxxxxx"
                  inputMode="tel"
                  value={walletPhone}
                  onChange={e => setWalletPhone(e.target.value)}
                />
              </div>
            )}
          </section>

          {error && (
            <div className="p-3 bg-[#FEE2E2] border border-[#FCA5A5] rounded-xl flex items-center gap-2 text-xs font-semibold text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={processing}
            className="w-full min-h-[48px] btn-3d font-bold rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {processing ? (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>
                  تأكيد الطلب التجريبي (<bdi dir="ltr">{plan.currency}{total}</bdi>)
                </span>
              </>
            )}
          </button>

          <p className="text-[11px] text-[#64748B] text-center flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
            <span>وضع معاينة: لا يتم خصم أي مبلغ حقيقي أو إرسال بيانات بطاقة.</span>
          </p>
        </form>

        {/* Order Summary Column */}
        <aside className="lg:col-span-5 lg:sticky lg:top-8 h-fit bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4">
          <div className="pb-4 border-b border-[#F1F5F9]">
            <span className="text-xs font-bold text-[#2563EB]">{plan.label}</span>
            <h2 className="text-lg font-extrabold text-[#0F172A] mt-0.5">{plan.title}</h2>
            <p className="text-xs text-[#64748B] mt-0.5">{plan.desc}</p>
          </div>

          <div>
            <div className="text-xs font-bold text-[#334155] mb-2">دورة الفوترة</div>
            <div className="grid grid-cols-2 gap-1 bg-[#F1F5F9] border border-[#E2E8F0] p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => handleCycleSwitch('monthly')}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${
                  selectedCycle === 'monthly'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                شهري (<bdi dir="ltr">{plan.currency}{plan.monthly}</bdi>)
              </button>
              <button
                type="button"
                onClick={() => handleCycleSwitch('yearly')}
                className={`py-2 rounded-lg transition-colors cursor-pointer ${
                  selectedCycle === 'yearly'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                سنوي (وفّر {savePct}%)
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs border-t border-[#F1F5F9] pt-4">
            {plan.includesPrefix && (
              <p className="font-bold text-[#0F172A]">{plan.includesPrefix}</p>
            )}
            <ul className="space-y-2 text-[#334155]">
              {plan.features.map(f => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#F1F5F9] space-y-2 text-xs">
            <div className="flex justify-between items-center text-[#64748B]">
              <span>المعادل الشهري</span>
              <span className="inline-flex items-center gap-2 tabular-nums">
                <bdi dir="ltr" className="text-[#0F172A] font-bold">
                  {plan.currency}{priceFor(plan, selectedCycle)}
                </bdi>
                {selectedCycle === 'yearly' && (
                  <bdi dir="ltr" className="line-through text-[#94A3B8]">
                    {plan.currency}{plan.monthly}
                  </bdi>
                )}
              </span>
            </div>
            {selectedCycle === 'yearly' && (
              <div className="flex justify-between items-center text-[#166534] font-bold">
                <span>التوفير السنوي</span>
                <span className="tabular-nums">
                  <bdi dir="ltr">{plan.currency}{saveAmt}</bdi> ({savePct}%)
                </span>
              </div>
            )}
            <div className="flex justify-between items-baseline text-base font-extrabold text-[#0F172A] pt-2 border-t border-[#F1F5F9]">
              <span>الإجمالي {selectedCycle === 'yearly' ? '(سنوي)' : '(شهري)'}</span>
              <bdi dir="ltr" className="text-[#2563EB] tabular-nums">
                {plan.currency}{total}
              </bdi>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};
