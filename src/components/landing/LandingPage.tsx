import React, { useState, useRef } from 'react';
import {
  Building2,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  TrendingDown,
  FileSpreadsheet,
  Lock,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Home,
  Menu,
  X,
  Play,
  Check,
  AlertTriangle,
  BarChart3,
  FileText,
} from 'lucide-react';
import { BrandMark } from '../brand/BrandMark';
import { Coin3D } from '../brand/Coin3D';
import { Reveal } from '../common/Reveal';
import { PLANS, BillingCycle, priceFor } from '../../data/plans';

interface LandingPageProps {
  onStartDemo: () => void;
  onSelectPlan: (planId: string, cycle: BillingCycle) => void;
  onOpenLogin: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onStartDemo, onSelectPlan, onOpenLogin }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const [previewTab, setPreviewTab] = useState<'admin' | 'resident'>('admin');
  const sceneRef = useRef<HTMLDivElement>(null);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // ميلان ثلاثي الأبعاد يتبع مؤشر الفأرة
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !sceneRef.current) return;
    const r = sceneRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    sceneRef.current.style.setProperty('--rx', `${(10 - y * 14).toFixed(2)}deg`);
    sceneRef.current.style.setProperty('--ry', `${(x * 16).toFixed(2)}deg`);
  };
  const handlePointerLeave = () => {
    if (!sceneRef.current) return;
    sceneRef.current.style.setProperty('--rx', '10deg');
    sceneRef.current.style.setProperty('--ry', '0deg');
  };

  const features = [
    {
      title: 'إدارة الوحدات والمحلات',
      desc: 'تسجيل الشقق والمحلات السكنية والتجارية مع تحديد الطوابق والملاك وشاغلي الوحدات.',
      icon: Home,
    },
    {
      title: 'إدارة الاشتراكات الشهرية',
      desc: 'ضبط مبالغ الاشتراكات وتخصيص رسوم مختلفة للمحلات أو الشقق الكبيرة بنقرة واحدة.',
      icon: CreditCard,
    },
    {
      title: 'تسجيل ومتابعة الدفعات',
      desc: 'توثيق الدفعات النقدية والبنكية مع كشف لحظي لمن سدد ومن تأخر.',
      icon: CheckCircle2,
    },
    {
      title: 'متابعة المتأخرات والديون',
      desc: 'احتساب تلقائي وفوري للأرصدة المستحقة على كل وحدة دون الحاجة لدفاتر ورقية.',
      icon: BarChart3,
    },
    {
      title: 'إدارة المصاريف والنفقات',
      desc: 'تبويب فواتير المصعد والكهرباء والصيانة وإصدار سندات صرف موثقة.',
      icon: TrendingDown,
    },
    {
      title: 'تقارير مالية جاهزة للطباعة',
      desc: 'كشوفات حساب شهرية وسنوية رسمية معتمدة لعرضها في اجتماعات السكان ولجان المبنى.',
      icon: FileText,
    },
    {
      title: 'إيصالات فورية عبر WhatsApp',
      desc: 'إصدار سند قبض فوري وإرسال تفاصيل السداد مباشرة لهاتف الساكن عبر واتساب.',
      icon: MessageCircle,
    },
    {
      title: 'استيراد ذكي من Excel',
      desc: 'رفع ملفات الإكسيل القديمة بضغطة زر مع فحص تلقائي وتفادي التكرار.',
      icon: FileSpreadsheet,
    },
    {
      title: 'بوابة خاصة ومحمية للساكن',
      desc: 'رابط خاص لكل ساكن وصاحب محل لمتابعة اشتراكاته وإيصالاته بكل خصوصية.',
      icon: Lock,
    },
  ];

  const steps = [
    {
      step: '01',
      title: 'أنشئ حساب المبنى',
      desc: 'حدد اسم البناية والمدينة والعملة المفضلة (شيكل، دينار، ريال، دولار).',
    },
    {
      step: '02',
      title: 'أضف الشقق والمحلات',
      desc: 'أدخل أرقام الوحدات أو ارفعها دفعة واحدة من ملف إكسيل بكل سرعة.',
    },
    {
      step: '03',
      title: 'حدد قيمة الاشتراكات',
      desc: 'اضبط مبالغ الرسوم الشهرية التلقائية للشقق أو المحلات التجارية.',
    },
    {
      step: '04',
      title: 'تابع الدفعات والمصاريف',
      desc: 'سجل السداد، أصدر إيصالات واتساب، وراقب سيولة الصندوق أولاً بأول.',
    },
  ];

  const faqs = [
    {
      q: 'هل يدعم البرنامج إدارة أكثر من مبنى في نفس الوقت؟',
      a: 'نعم بالتأكيد. منصة "صندوقي" تدعم تعدد المباني والمجمعات بحسابات مستقلة تماماً، ومثالية للجان المباني، والملاك، وشركات إدارة الأملاك.',
    },
    {
      q: 'كيف يضمن النظام خصوصية بيانات السكان والمحلات؟',
      a: 'يمتلك كل ساكن أو محل بوابة دخول خاصة تقتصر على عرض اشتراكاته وإيصالاته الخاصة فقط، ولا يمكن لأي ساكن رؤية دفعات أو خصوصيات جيرانه.',
    },
    {
      q: 'هل يمكنني إرسال إيصال السداد للساكن عبر تطبيق WhatsApp؟',
      a: 'نعم، فور حفظ أي دفعة، ينشئ النظام إيصالاً رسمياً مع زر إرسال مباشر يفتح تطبيق واتساب برسالة منسقة تشمل رقم الإيصال، المبلغ، والتاريخ.',
    },
    {
      q: 'لدي ملف إكسيل قديم للحسابات، هل يمكنني رفعه؟',
      a: 'بالتأكيد! يتضمن النظام أداة استيراد ذكية تدعم ملفات (.xlsx, .csv)، تفحص البيانات تلقائياً وتمنع تكرار أي سجلات قبل الحفظ النهائي.',
    },
    {
      q: 'هل يعمل النظام بسلاسة على الهواتف الذكية؟',
      a: 'نعم، صُمم "صندوقي" بفلسفة Mobile-First ليعمل كأنه تطبيق هاتف مخصص على آيفون وأندرويد دون الحاجة لأي تنزيل أو إعداد معقد.',
    },
  ];

  return (
    <div className="dark-zone min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-amber-200 selection:text-amber-950 overflow-x-hidden">

      {/* 1. Header (داكن مدمج ومتجاوب) */}
      <header className="sticky top-0 z-50 bg-[#070b14]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2 cursor-pointer select-none shrink-0"
          >
            <BrandMark size={32} />
            <div>
              <span className="text-base sm:text-lg font-black text-white tracking-tight leading-tight block whitespace-nowrap">صندوقي</span>
              <span className="text-[10px] text-slate-400 font-medium hidden sm:block">إدارة أموال المباني</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-300">
            <button onClick={() => scrollToSection('features')} className="hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap">المميزات</button>
            <button onClick={() => scrollToSection('how-it-works')} className="hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap">كيف يعمل</button>
            <button onClick={() => scrollToSection('preview')} className="hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap">معاينة النظام</button>
            <button onClick={() => scrollToSection('pricing')} className="hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap">الأسعار</button>
            <button onClick={() => scrollToSection('faq')} className="hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap">الأسئلة الشائعة</button>
          </nav>

          <div className="flex items-center gap-1 sm:gap-3 shrink-0">
            <button
              onClick={onOpenLogin}
              className="whitespace-nowrap min-h-[40px] px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-bold text-stone-200 hover:text-white transition-colors cursor-pointer"
            >
              تسجيل الدخول
            </button>
            <button
              onClick={onStartDemo}
              className="whitespace-nowrap btn-3d min-h-[38px] sm:min-h-[44px] px-3 sm:px-5 py-1.5 text-xs sm:text-sm font-black rounded-xl cursor-pointer inline-flex items-center justify-center"
            >
              ابدأ الآن
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center p-1.5 text-stone-200 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
              aria-label="القائمة الرئيسية"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-[#0b1224] border-t border-white/10 px-4 pt-2 pb-4 space-y-2 shadow-2xl">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                ['features', 'المميزات'],
                ['how-it-works', 'كيف يعمل'],
                ['preview', 'معاينة النظام'],
                ['pricing', 'الأسعار'],
                ['faq', 'الأسئلة الشائعة'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => scrollToSection(id)}
                  className="w-full min-h-[42px] text-right px-3 text-xs font-semibold text-stone-200 hover:bg-white/10 rounded-xl"
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
              <button
                onClick={() => { setMobileMenuOpen(false); onOpenLogin(); }}
                className="w-full min-h-[42px] py-2 text-center text-xs font-bold text-white btn-ghost-3d rounded-xl"
              >
                تسجيل الدخول
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); onStartDemo(); }}
                className="btn-3d w-full min-h-[42px] py-2 text-center text-xs font-black rounded-xl"
              >
                ابدأ مجاناً
              </button>
            </div>
          </div>
        )}
      </header>

      {/* 2. Hero ثلاثي الأبعاد - مدمج وأنيق على التلفون */}
      <section className="relative mesh-dark text-white pt-6 sm:pt-16 pb-8 sm:pb-24 px-4 sm:px-6 overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-[60%] grid-floor pointer-events-none" aria-hidden="true" />
        <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-amber-500/20 blur-3xl glow-pulse pointer-events-none" aria-hidden="true" />
        <div className="absolute top-40 -right-20 w-80 h-80 rounded-full bg-indigo-500/20 blur-3xl glow-pulse pointer-events-none" aria-hidden="true" />

        <div className="relative max-w-4xl mx-auto text-center space-y-2.5 sm:space-y-6">
          <p className="text-[11px] sm:text-xs font-bold tracking-wide text-amber-300">
            منصة إدارة أموال وصناديق المباني
          </p>

          <h1 className="text-[1.65rem] sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.28] sm:leading-[1.15] text-balance">
            إدارة صندوق المبنى
            <span className="block mt-0.5 sm:mt-1 text-gold-grad">أسهل وأوضح من أي وقت</span>
          </h1>

          <p className="text-xs sm:text-lg text-stone-300 max-w-2xl mx-auto leading-relaxed px-1">
            الاشتراكات، الدفعات، والمصاريف من جوالك بشفافية تامة.
          </p>

          <div className="pt-1 sm:pt-4 grid grid-cols-2 sm:flex sm:flex-row items-center justify-center gap-2 sm:gap-3 max-w-sm mx-auto sm:max-w-none">
            <button
              onClick={onStartDemo}
              className="btn-3d w-full sm:w-auto min-h-[44px] sm:min-h-[52px] px-4 sm:px-7 py-2 text-xs sm:text-base font-black rounded-xl sm:rounded-2xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>ابدأ مجاناً</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={() => scrollToSection('preview')}
              className="btn-ghost-3d w-full sm:w-auto min-h-[44px] sm:min-h-[52px] px-4 sm:px-6 py-2 text-xs sm:text-base font-bold rounded-xl sm:rounded-2xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white text-white" />
              <span>معاينة حية</span>
            </button>
          </div>

          <p className="hidden sm:block text-xs text-stone-400 font-medium">
            بدون بطاقة ائتمان · جاهز بدقيقة · متوافق مع الجوال
          </p>
        </div>

        {/* مشهد المعاينة */}
        <div id="preview" className="relative max-w-5xl mx-auto mt-5 sm:mt-16">
          <div className="flex items-center justify-center mb-3.5 sm:mb-6">
            <div className="glass-dark p-1 rounded-xl flex items-center text-[11px] sm:text-xs font-bold">
              <button
                onClick={() => setPreviewTab('admin')}
                className={`min-h-[36px] px-3.5 sm:px-4 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  previewTab === 'admin' ? 'bg-amber-500 text-stone-950 font-black' : 'text-stone-300 hover:text-white'
                }`}
              >
                لوحة تحكم المدير
              </button>
              <button
                onClick={() => setPreviewTab('resident')}
                className={`min-h-[36px] px-3.5 sm:px-4 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  previewTab === 'resident' ? 'bg-amber-500 text-stone-950 font-black' : 'text-stone-300 hover:text-white'
                }`}
              >
                بوابة الساكن الخاصة
              </button>
            </div>
          </div>

          <div
            className="scene-3d relative"
            ref={sceneRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            style={{ ['--rx' as string]: '10deg', ['--ry' as string]: '0deg' }}
          >
            {/* عملات طافية على الشاشات المتوسطة والكبيرة فقط */}
            <Coin3D size={64} className="absolute -top-8 right-2 sm:right-6 float-3d z-20 hidden sm:block" />
            <Coin3D size={38} className="absolute top-1/3 -left-4 sm:-left-8 float-3d-slow z-20 hidden sm:block" />
            <Coin3D size={26} className="absolute bottom-10 right-6 sm:right-16 float-3d z-20 hidden sm:block" />

            {/* بطاقات إحصاء زجاجية طافية */}
            <div className="hidden md:block absolute -left-6 top-10 z-30 float-3d" style={{ transform: 'translateZ(90px)' }}>
              <div className="glass-3d rounded-2xl px-4 py-3 w-48">
                <div className="text-[11px] text-slate-500 font-semibold">نسبة التحصيل</div>
                <div className="text-2xl font-black text-emerald-600 tabular-nums">77%</div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full w-[77%] rounded-full bg-gradient-to-l from-emerald-400 to-emerald-600" />
                </div>
              </div>
            </div>
            <div className="hidden md:block absolute -right-8 bottom-16 z-30 float-3d-slow" style={{ transform: 'translateZ(110px)' }}>
              <div className="glass-3d rounded-2xl px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl icon-3d flex items-center justify-center">
                  <CheckCircle2 className="w-4.5 h-4.5 text-amber-700" />
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 font-semibold">إيصال جديد</div>
                  <div className="text-sm font-black text-slate-900">150 ₪ · إرسال واتساب</div>
                </div>
              </div>
            </div>

            {/* شاشة المعاينة */}
            <div className="tilt-stage glass-3d rounded-2xl sm:rounded-3xl overflow-hidden text-slate-900">
              <div className="bg-slate-100 px-3 sm:px-4 py-2 sm:py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-rose-400" />
                  <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-400" />
                  <span className="font-mono text-[10px] sm:text-[11px] text-slate-400 mr-1 sm:mr-2">sandoqi.app/demo</span>
                </div>
                <span className="text-amber-400 font-bold text-[10px] sm:text-[11px]">
                  معاينة تفاعلية
                </span>
              </div>

              <div className="p-3 sm:p-6 lg:p-8 bg-slate-50">
                {previewTab === 'admin' ? (
                  <div className="space-y-2.5 sm:space-y-6">
                    <div className="flex items-center justify-between gap-2 bg-white p-2.5 sm:p-4 rounded-xl border border-slate-200">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
                          <Building2 className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-slate-900 text-xs sm:text-base truncate">برج الياسمين السكني</div>
                          <div className="text-[10px] sm:text-xs text-slate-500 truncate">12 شقة · 4 محلات · 150 ₪</div>
                        </div>
                      </div>
                      <button
                        onClick={onStartDemo}
                        className="btn-3d text-[10px] sm:text-xs font-black px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        + دفعة
                      </button>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
                      <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-slate-200">
                        <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 block">المطلوب</span>
                        <div className="text-sm sm:text-xl font-black text-slate-900 tabular-nums mt-0.5">18,600 ₪</div>
                        <span className="text-[10px] text-slate-400 mt-0.5 hidden sm:block">اشتراكات مستحقة</span>
                      </div>
                      <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-slate-200">
                        <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 block">المدفوع</span>
                        <div className="text-sm sm:text-xl font-black text-emerald-700 tabular-nums mt-0.5">14,250 ₪</div>
                        <span className="text-[10px] text-emerald-700 font-bold mt-0.5 hidden sm:block">نسبة التحصيل: 77%</span>
                      </div>
                      <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-slate-200">
                        <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 block">المتأخرات</span>
                        <div className="text-sm sm:text-xl font-black text-rose-600 tabular-nums mt-0.5">4,350 ₪</div>
                        <span className="text-[10px] text-rose-600 mt-0.5 hidden sm:block">3 وحدات متأخرة</span>
                      </div>
                      <div className="bg-white p-2.5 sm:p-4 rounded-xl border border-slate-200">
                        <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 block">رصيد الصندوق</span>
                        <div className="text-sm sm:text-xl font-black text-amber-700 tabular-nums mt-0.5">8,950 ₪</div>
                        <span className="text-[10px] text-amber-700 font-bold mt-0.5 hidden sm:block">السيولة النقدية المتاحة</span>
                      </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-4">
                      <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-slate-100">
                        <span className="text-[11px] sm:text-xs font-bold text-slate-800">آخر الدفعات</span>
                        <span className="hidden sm:inline text-[11px] text-amber-700 font-bold">تحديث فوري</span>
                      </div>
                      <div className="space-y-1.5 sm:space-y-2.5">
                        {[
                          { ini: 'ش 4', name: 'خالد عبد الرحمن', meta: '03-2026 · نقداً', amt: '150 ₪', rc: '#2026-042' },
                          { ini: 'م 1', name: 'صيدلية النور', meta: '03-2026 · بنكي', amt: '300 ₪', rc: '#2026-041' },
                          { ini: 'ش 8', name: 'طارق العبد', meta: '02-2026 · محفظة', amt: '150 ₪', rc: '#2026-040', hideMobile: true },
                        ].map((p, i, arr) => (
                          <div
                            key={p.rc}
                            className={`${p.hideMobile ? 'hidden sm:flex' : 'flex'} items-center justify-between text-xs py-1 ${i < arr.length - 1 ? 'sm:border-b border-slate-100' : ''}`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                                {p.ini}
                              </div>
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900 block text-[11px] sm:text-xs truncate">{p.name}</span>
                                <span className="text-[10px] text-slate-500">{p.meta}</span>
                              </div>
                            </div>
                            <div className="text-left shrink-0">
                              <span className="font-bold text-emerald-700 block tabular-nums text-[11px] sm:text-xs">{p.amt}</span>
                              <span className="text-[10px] text-slate-400 font-mono hidden sm:block">إيصال {p.rc}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 sm:space-y-4">
                    <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl icon-3d flex items-center justify-center font-black text-stone-950 text-xs">
                            ش 4
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-xs sm:text-sm">مرحباً خالد عبد الرحمن</div>
                            <div className="text-[10px] sm:text-xs text-slate-500">شقة 4 · الطابق الثاني</div>
                          </div>
                        </div>
                        <span className="text-emerald-700 text-[10px] sm:text-[11px] font-bold whitespace-nowrap">
                          مسدد ✓
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                      <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200">
                        <span className="text-[10px] sm:text-[11px] text-slate-500 block">الاشتراك</span>
                        <span className="text-xs sm:text-base font-black text-slate-900 block mt-0.5 tabular-nums">150 ₪</span>
                      </div>
                      <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200">
                        <span className="text-[10px] sm:text-[11px] text-slate-500 block">المدفوع</span>
                        <span className="text-xs sm:text-base font-black text-emerald-700 block mt-0.5 tabular-nums">1,800 ₪</span>
                      </div>
                      <div className="bg-white p-2.5 sm:p-3.5 rounded-xl border border-slate-200">
                        <span className="text-[10px] sm:text-[11px] text-slate-500 block">المتبقي</span>
                        <span className="text-xs sm:text-base font-black text-slate-700 block mt-0.5 tabular-nums">0 ₪</span>
                      </div>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 sm:p-3 text-[11px] sm:text-xs text-blue-700 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>خصوصية تامة: بياناتك وإيصالاتك متاحة لك فقط.</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. المشكلة مقابل الحل */}
      <section className="py-6 sm:py-20 px-3 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-4 sm:mb-12">
            <h2 className="text-lg sm:text-4xl font-black text-slate-900 tracking-tight text-balance">
              لماذا يحتاج مبناك إلى <span className="text-gold-grad">"صندوقي"</span>؟
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:gap-6">
            <div className="bg-slate-50 p-3 sm:p-6 rounded-xl sm:rounded-2xl border border-rose-200/80 space-y-2 sm:space-y-4">
              <div className="flex items-center gap-1.5 text-rose-600 font-bold text-[11px] sm:text-sm">
                <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>قبل صندوقي</span>
              </div>
              <ul className="space-y-1.5 sm:space-y-3 text-[11px] sm:text-sm text-stone-300">
                {[
                  ['دفاتر مبعثرة', 'دفاتر ورقية وفواتير مبعثرة وسهلة الضياع.'],
                  ['خلافات الدفعات', 'خلافات مع الجيران حول الدفعات السابقة.'],
                  ['إكسيل معقد', 'ملفات إكسيل معقدة وصعبة من الجوال.'],
                  ['رصيد غير واضح', 'صعوبة معرفة الرصيد الفعلي للصندوق.'],
                ].map(([short, full], i) => (
                  <li key={i} className={`flex items-start gap-1.5 ${i === 3 ? 'hidden sm:flex' : ''}`}>
                    <span className="text-rose-500 font-black shrink-0">✕</span>
                    <span className="sm:hidden">{short}</span>
                    <span className="hidden sm:inline">{full}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative bg-slate-950 text-white p-3 sm:p-6 rounded-xl sm:rounded-2xl border border-amber-500/40 space-y-2 sm:space-y-4 overflow-hidden">
              <div className="absolute -top-16 -left-16 w-48 h-48 rounded-full bg-amber-500/20 blur-3xl pointer-events-none" aria-hidden="true" />
              <div className="relative flex items-center gap-1.5 text-amber-300 font-bold text-[11px] sm:text-sm">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                <span>مع صندوقي</span>
              </div>
              <ul className="relative space-y-1.5 sm:space-y-3 text-[11px] sm:text-sm text-stone-200">
                {[
                  ['إيصال واتساب فوري', 'إيصال رقمي فوري يُرسل عبر WhatsApp.'],
                  ['كشف حساب لحظي', 'كشف حساب لحظي لكل شقة ومحل بضغطة زر.'],
                  ['بوابة خاصة للساكن', 'بوابة خاصة لكل ساكن لمتابعة رصيده.'],
                  ['تقارير جاهزة', 'تقارير واضحة جاهزة للطباعة والمشاركة.'],
                ].map(([short, full], i) => (
                  <li key={i} className={`flex items-start gap-1.5 ${i === 3 ? 'hidden sm:flex' : ''}`}>
                    <span className="text-amber-400 font-black shrink-0">✓</span>
                    <span className="sm:hidden">{short}</span>
                    <span className="hidden sm:inline">{full}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 4. المميزات - بلاطات أنظف بدون نصوص مقطوعة على التلفون */}
      <section id="features" className="py-6 sm:py-24 px-3 sm:px-6 bg-slate-50 relative overflow-hidden">
        <div className="max-w-6xl mx-auto relative">
          <div className="text-center max-w-2xl mx-auto mb-4 sm:mb-14">
            <h2 className="text-lg sm:text-4xl font-black text-slate-900 tracking-tight text-balance">
              كل ما تحتاجه لإدارة الصندوق
            </h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-6">
            {features.map((item, idx) => {
              const Icon = item.icon;
              const isLastOdd = idx === features.length - 1;
              return (
                <div
                  key={idx}
                  className={`lift-3d group bg-white p-2.5 sm:p-6 rounded-xl sm:rounded-2xl border border-slate-200 flex flex-row items-center gap-2 sm:flex-col sm:items-start sm:gap-0 ${
                    isLastOdd ? 'col-span-2 lg:col-span-1' : ''
                  }`}
                >
                  <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl icon-3d flex items-center justify-center shrink-0 sm:mb-5">
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-stone-950" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[11px] sm:text-base font-black text-slate-900 sm:mb-1 leading-snug">{item.title}</h3>
                    <p className="hidden sm:block text-sm text-slate-500 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. كيف يعمل - 2×2 مدمج ونظيف */}
      <section id="how-it-works" className="py-6 sm:py-24 px-3 sm:px-6 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-xl mx-auto mb-4 sm:mb-14">
            <h2 className="text-lg sm:text-4xl font-black text-slate-900 tracking-tight">كيف يعمل؟</h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-5">
            {steps.map((s, i) => (
              <div key={i} className="bg-slate-950 text-white p-3 sm:p-6 rounded-xl sm:rounded-2xl border border-slate-200 flex flex-col">
                <span className="text-base sm:text-3xl font-black text-gold-grad font-mono mb-0.5 sm:mb-4">{s.step}</span>
                <h3 className="text-[11px] sm:text-base font-black text-white sm:mb-1 leading-snug">{s.title}</h3>
                <p className="hidden sm:block text-xs text-stone-400 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Pricing Section */}
      <section id="pricing" className="py-6 sm:py-20 px-3 sm:px-6 bg-slate-50">
        <div className="max-w-5xl mx-auto">
          <Reveal>
            <div className="text-center max-w-xl mx-auto mb-4 sm:mb-12">
              <h2 className="text-lg sm:text-4xl font-black text-slate-900">
                خطط أسعار تناسب كل مبنى
              </h2>
              <div className="mt-3 sm:mt-5 inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
                <button
                  onClick={() => setBillingCycle('monthly')}
                  className={`min-h-[34px] px-3.5 sm:px-4 py-1 rounded-lg transition-all cursor-pointer ${
                    billingCycle === 'monthly' ? 'bg-amber-500 text-stone-950 font-black' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  دفع شهري
                </button>
                <button
                  onClick={() => setBillingCycle('yearly')}
                  className={`min-h-[34px] px-3.5 sm:px-4 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    billingCycle === 'yearly' ? 'bg-amber-500 text-stone-950 font-black' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  <span>دفع سنوي</span>
                  <span className={`text-[10px] font-bold ${billingCycle === 'yearly' ? 'text-stone-950/80' : 'text-amber-300'}`}>
                    (وفّر 25%)
                  </span>
                </button>
              </div>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-6 items-stretch">
            {PLANS.map((plan, idx) => {
              const price = priceFor(plan, billingCycle);
              const hl = !!plan.highlighted;
              return (
                <Reveal key={plan.id} delay={idx * 80}>
                  <div
                    className={`hover-lift relative h-full bg-white rounded-2xl p-3.5 sm:p-6 flex flex-col justify-between ${
                      hl ? 'border-2 border-amber-500 md:-translate-y-2' : 'border border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className={`text-[11px] sm:text-xs font-bold ${hl ? 'text-amber-400' : 'text-slate-400'}`}>
                          {plan.label}
                        </span>
                        {hl && (
                          <span className="text-[10px] font-black text-amber-300">الأكثر طلباً</span>
                        )}
                      </div>
                      <div className="flex items-baseline justify-between gap-2 sm:block">
                        <h3 className="text-sm sm:text-xl font-black text-slate-900">{plan.title}</h3>
                        <div className="flex items-baseline gap-1 sm:my-4 shrink-0">
                          <span key={`${plan.id}-${billingCycle}`} className="text-xl sm:text-3xl font-black text-slate-900 tabular-nums anim-fade-in">
                            {plan.currency}{price}
                          </span>
                          <span className="text-[10px] sm:text-xs text-slate-400">/ شهر</span>
                        </div>
                      </div>
                      <ul className="grid grid-cols-1 gap-1 sm:gap-2.5 text-[11px] sm:text-xs pt-2 sm:pt-3 mt-2 border-t border-slate-200 text-stone-300">
                        {plan.features.map((f, fIdx) => (
                          <li key={f} className={`items-center gap-1.5 ${fIdx >= 3 ? 'hidden sm:flex' : 'flex'}`}>
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      onClick={() => onSelectPlan(plan.id, billingCycle)}
                      className={`mt-3 sm:mt-6 w-full min-h-[40px] sm:min-h-[44px] py-2 rounded-xl text-xs cursor-pointer transition-all ${
                        hl
                          ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 font-black'
                          : 'bg-slate-50 border border-slate-200 hover:border-amber-500 text-slate-900 font-bold'
                      }`}
                    >
                      {plan.ctaLabel}
                    </button>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. الأسئلة الشائعة */}
      <section id="faq" className="py-6 sm:py-24 px-3 sm:px-6 bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-3.5 sm:mb-12">
            <h2 className="text-lg sm:text-3xl font-black text-slate-900 tracking-tight">الأسئلة الشائعة</h2>
          </div>
          <div className="space-y-1.5 sm:space-y-3">
            {faqs.map((faq, i) => {
              const isOpen = openFaqIndex === i;
              return (
                <div
                  key={i}
                  className={`rounded-xl border overflow-hidden transition-all ${
                    isOpen ? 'bg-slate-950 text-white border-amber-500/50' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <button
                    onClick={() => setOpenFaqIndex(isOpen ? null : i)}
                    className="w-full min-h-[42px] sm:min-h-[52px] px-3 sm:px-5 py-2 sm:py-3.5 text-right flex items-center justify-between gap-2 text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <span className={`shrink-0 ${isOpen ? 'text-amber-300' : 'text-slate-400'}`}>
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-3 sm:px-5 pb-3 pt-2 text-[11px] sm:text-sm text-stone-300 leading-relaxed border-t border-white/10">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. CTA */}
      <section className="relative py-7 sm:py-24 px-4 sm:px-6 mesh-dark text-white text-center overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-[70%] grid-floor pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-2xl mx-auto space-y-3 sm:space-y-5">
          <div className="hidden sm:flex items-center justify-center gap-3 mb-2">
            <Coin3D size={44} />
            <Coin3D size={68} style={{ animationDelay: '-2s' }} />
            <Coin3D size={36} style={{ animationDelay: '-4s' }} />
          </div>
          <h2 className="text-lg sm:text-4xl font-black leading-tight text-balance">
            جاهز لتنظيم صندوق <span className="text-gold-grad">مبناك</span>؟
          </h2>
          <p className="hidden sm:block text-sm text-stone-300 leading-relaxed max-w-lg mx-auto">
            انضم لمئات لجان المباني والملاك واستمتع بتوثيق مالي دقيق وشفافية كاملة.
          </p>
          <div className="pt-0.5 grid grid-cols-2 sm:flex sm:flex-row items-center justify-center gap-2 sm:gap-3 max-w-sm mx-auto sm:max-w-none">
            <button
              onClick={onStartDemo}
              className="btn-3d w-full sm:w-auto min-h-[44px] sm:min-h-[52px] px-4 sm:px-8 py-2 text-xs sm:text-sm font-black rounded-xl sm:rounded-2xl inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>ابدأ مجاناً</span>
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={onOpenLogin}
              className="btn-ghost-3d w-full sm:w-auto min-h-[44px] sm:min-h-[52px] px-4 sm:px-6 py-2 text-xs sm:text-sm font-bold rounded-xl sm:rounded-2xl cursor-pointer whitespace-nowrap"
            >
              تسجيل الدخول
            </button>
          </div>
        </div>
      </section>

      {/* 9. التذييل */}
      <footer className="bg-[#070b14] text-slate-400 border-t border-white/10 py-4 sm:py-8 px-4 sm:px-6 text-xs">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2">
            <BrandMark size={24} />
            <span className="font-black text-white text-xs sm:text-sm">صندوقي</span>
            <span className="text-slate-500 mr-2 hidden sm:inline">· المنصة السحابية الموحدة لإدارة أموال المباني</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-6 font-medium text-[11px] sm:text-xs">
            <button onClick={() => scrollToSection('features')} className="hover:text-amber-300 cursor-pointer">المميزات</button>
            <button onClick={() => scrollToSection('pricing')} className="hover:text-amber-300 cursor-pointer">الأسعار</button>
            <button onClick={() => scrollToSection('faq')} className="hover:text-amber-300 cursor-pointer">الأسئلة الشائعة</button>
            <button onClick={onOpenLogin} className="hover:text-amber-300 cursor-pointer">تسجيل الدخول</button>
          </div>
          <div className="text-slate-500 text-[10px] sm:text-[11px]">
            © {new Date().getFullYear()} صندوقي
          </div>
        </div>
      </footer>
    </div>
  );
};
