import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  Landmark,
  Smartphone,
  Lock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { getPlan, priceFor, BillingCycle, Plan } from '../../data/plans';
import { subscriptionService } from '../../services/subscriptionService';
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
  'w-full min-h-[46px] bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all';

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ planId, cycle, onBack, onOpenLogin }) => {
  const plan = getPlan(planId) as Plan | undefined;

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

  const total = useMemo(() => {
    if (!plan) return 0;
    return cycle === 'yearly' ? plan.yearly * 12 : plan.monthly;
  }, [plan, cycle]);

  if (!plan) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm text-slate-600">الباقة المختارة غير موجودة.</p>
        <button onClick={onBack} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold">
          العودة إلى الأسعار
        </button>
      </div>
    );
  }

  const validate = (): string | null => {
    if (!buildingName.trim()) return 'أدخل اسم المبنى.';
    if (!fullName.trim()) return 'أدخل اسمك الكامل.';
    if (onlyDigits(phone).length < 9) return 'أدخل رقم هاتف صحيحاً.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'أدخل بريداً إلكترونياً صحيحاً.';
    if (method === 'card') {
      if (onlyDigits(cardNumber).length !== 16) return 'رقم البطاقة يجب أن يتكون من 16 رقماً.';
      if (!validExpiry(expiry)) return 'تاريخ انتهاء البطاقة غير صالح.';
      if (onlyDigits(cvc).length < 3) return 'رمز CVC غير صحيح.';
    }
    if (method === 'wallet' && onlyDigits(walletPhone).length < 9) return 'أدخل رقم المحفظة الإلكترونية.';
    return null;
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setProcessing(true);
    // دفع تجريبي: لا يتم خصم أي مبلغ حقيقي ولا إرسال بيانات البطاقة لأي جهة.
    setTimeout(() => {
      setProcessing(false);
      const newOrderId = `SND-${Date.now().toString(36).toUpperCase().slice(-8)}`;
      subscriptionService.activate(plan.id, cycle, newOrderId);
      setOrderId(newOrderId);
    }, 1400);
  };

  if (orderId) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-blue-100 p-8 text-center shadow-[0_20px_50px_-20px_rgba(37,99,235,0.25)] anim-fade-up">
          <div className="w-16 h-16 mx-auto rounded-full bg-blue-50 flex items-center justify-center mb-4 anim-fade-in">
            <CheckCircle2 className="w-9 h-9 text-blue-600" />
          </div>
          <h1 className="text-xl font-black text-slate-900">تم استلام طلبك بنجاح</h1>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            باقة {plan.title} ({cycle === 'yearly' ? 'سنوي' : 'شهري'}) · رقم الطلب
          </p>
          <div className="mt-3 inline-block font-mono font-bold text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-1.5">
            {orderId}
          </div>
          <p className="text-[11px] text-slate-400 mt-4">
            هذه عملية تجريبية، لم يتم خصم أي مبلغ. سنرسل تفاصيل التفعيل إلى بريدك: {email}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button onClick={onOpenLogin} className="w-full min-h-[48px] bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm shadow-sm">
              تسجيل الدخول إلى حسابي
            </button>
            <button onClick={onBack} className="w-full min-h-[44px] text-xs font-bold text-slate-500 hover:text-blue-700">
              العودة إلى الصفحة الرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  const methods = [
    { id: 'card' as const, label: 'بطاقة', Icon: CreditCard },
    { id: 'bank' as const, label: 'تحويل بنكي', Icon: Landmark },
    { id: 'wallet' as const, label: 'محفظة', Icon: Smartphone },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/70 via-white to-white text-slate-900">
      <header className="bg-white/90 backdrop-blur border-b border-blue-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button onClick={onBack} className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-700">
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى الأسعار</span>
          </button>
          <div className="flex items-center gap-2">
            <BrandMark size={30} />
            <span className="text-xs font-bold text-blue-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> دفع آمن
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* نموذج الدفع */}
        <form
          onSubmit={handlePay}
          className="lg:col-span-3 bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 shadow-[0_20px_50px_-30px_rgba(37,99,235,0.25)] space-y-6 anim-fade-up"
        >
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">إتمام الاشتراك</h1>
            <p className="text-xs text-slate-500 mt-1">أدخل بيانات المبنى وطريقة الدفع المناسبة لك.</p>
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-bold text-blue-900">بيانات المبنى</h2>
            <input className={inputCls} placeholder="اسم المبنى أو المجمع" value={buildingName} onChange={e => setBuildingName(e.target.value)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input className={inputCls} placeholder="الاسم الكامل" value={fullName} onChange={e => setFullName(e.target.value)} />
              <input className={`${inputCls} text-left font-mono`} placeholder="رقم الهاتف" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
            <input className={`${inputCls} text-left font-mono`} placeholder="البريد الإلكتروني" type="email" value={email} onChange={e => setEmail(e.target.value)} />
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold text-blue-900">طريقة الدفع</h2>
            <div className="grid grid-cols-3 gap-2">
              {methods.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setMethod(id); setError(null); }}
                  className={`min-h-[64px] rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all ${
                    method === id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 ring-4 ring-blue-100'
                      : 'border-slate-200 text-slate-500 hover:border-blue-200 hover:text-blue-700'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {method === 'card' && (
              <div className="space-y-3 anim-fade-in">
                <input className={`${inputCls} text-left font-mono tracking-wider`} placeholder="0000 0000 0000 0000" inputMode="numeric" value={cardNumber} onChange={e => setCardNumber(formatCard(e.target.value))} />
                <div className="grid grid-cols-2 gap-3">
                  <input className={`${inputCls} text-left font-mono`} placeholder="MM/YY" inputMode="numeric" value={expiry} onChange={e => setExpiry(formatExpiry(e.target.value))} />
                  <input className={`${inputCls} text-left font-mono`} placeholder="CVC" inputMode="numeric" maxLength={4} value={cvc} onChange={e => setCvc(onlyDigits(e.target.value).slice(0, 4))} />
                </div>
              </div>
            )}
            {method === 'bank' && (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-900 leading-relaxed anim-fade-in">
                حوّل المبلغ إلى الحساب البنكي للمنصة، واذكر اسم المبنى كمرجع للتحويل. سيتم تفعيل الاشتراك بعد تأكيد التحويل.
              </div>
            )}
            {method === 'wallet' && (
              <div className="space-y-3 anim-fade-in">
                <input className={`${inputCls} text-left font-mono`} placeholder="رقم المحفظة الإلكترونية" inputMode="tel" value={walletPhone} onChange={e => setWalletPhone(e.target.value)} />
              </div>
            )}
          </section>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700 anim-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={processing}
            className="w-full min-h-[52px] bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-black rounded-xl text-sm shadow-[0_12px_24px_-12px_rgba(37,99,235,0.7)] flex items-center justify-center gap-2 transition-all disabled:opacity-70"
          >
            {processing ? (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>ادفع {plan.currency}{total} وفعّل الاشتراك</span>
              </>
            )}
          </button>
          <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> صفحة تجريبية: لا يتم خصم أي مبلغ حقيقي.
          </p>
        </form>

        {/* ملخص الطلب */}
        <aside className="lg:col-span-2 lg:sticky lg:top-8 h-fit bg-white rounded-3xl border border-blue-100 p-5 sm:p-6 shadow-[0_20px_50px_-30px_rgba(37,99,235,0.25)] anim-fade-up" style={{ animationDelay: '120ms' }}>
          <span className="inline-block text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">{plan.label}</span>
          <h2 className="text-lg font-black mt-2">{plan.title}</h2>
          <p className="text-xs text-slate-500 mt-1">{plan.desc}</p>

          <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
            <span className="font-semibold text-slate-500">دورة الفوترة</span>
            <span className="font-black text-blue-700">{cycle === 'yearly' ? 'سنوي (وفّر حتى 25%)' : 'شهري'}</span>
          </div>

          <ul className="mt-4 space-y-2 text-xs text-slate-600 border-t border-slate-100 pt-4">
            {plan.features.map(f => (
              <li key={f} className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>{f}</span>
              </li>
            ))}
          </ul>

          <div className="mt-5 pt-4 border-t border-slate-100 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-500">
              <span>السعر الشهري</span>
              <span>{plan.currency}{priceFor(plan, cycle)}</span>
            </div>
            <div className="flex justify-between text-base font-black text-slate-900 pt-1">
              <span>الإجمالي {cycle === 'yearly' ? '(سنوي)' : '(شهري)'}</span>
              <span className="text-blue-700">{plan.currency}{total}</span>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};
