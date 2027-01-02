import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Lock,
  Menu,
  MessageCircle,
  Minus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BrandMark } from '../brand/BrandMark';
import heroBuildingImg from '../../assets/images/hero_building_daylight_1798784470111.jpg';
import {
  PLANS,
  PLAN_COMPARISON,
  PlanId,
  BillingCycle,
  priceFor,
  annualTotal,
  annualSavings,
  savingsPercent,
  maxSavingsPercent,
} from '../../data/plans';
import { trackEvent } from '../../services/analyticsService';

interface LandingPageProps {
  onStartDemo: () => void;
  onSelectPlan: (planId: string, cycle: BillingCycle) => void;
  onTryPlan: (planId: PlanId) => void;
  onOpenLogin: () => void;
}

const CORE_FEATURES = [
  {
    num: '01',
    title: 'إيصالات واتساب فورية',
    desc: 'سند قبض مرقم يُرسل للساكن مباشرة فور حفظ الدفعة.',
    icon: MessageCircle,
    tone: 'blue' as const,
  },
  {
    num: '02',
    title: 'كشف المتأخرات تلقائياً',
    desc: 'اعرف فوراً من سدّد ومن تأخر وصافي رصيد الصندوق.',
    icon: BarChart3,
    tone: 'teal' as const,
  },
  {
    num: '03',
    title: 'استيراد من Excel',
    desc: 'ارفع ملفات .xlsx أو .csv القديمة دون إعادة إدخال.',
    icon: FileSpreadsheet,
    tone: 'blue' as const,
  },
  {
    num: '04',
    title: 'بوابة معزولة للساكن',
    desc: 'كل شقة ترى إيصالاتها ورصيدها فقط بخصوصية تامة.',
    icon: Lock,
    tone: 'teal' as const,
  },
];

const FAQS = [
  {
    q: 'هل يرى الساكن دفعات جيرانه؟',
    a: 'لا. لكل وحدة حساب دخول معزول يعرض اشتراكاتها وإيصالاتها فقط، وبيانات الصندوق الكلية متاحة للمدير فقط.',
  },
  {
    q: 'هل يمكنني نقل حسابات Excel القديمة؟',
    a: 'نعم، ارفع ملف (.xlsx أو .csv) مباشرة ويفحص النظام البيانات لمنع التكرار قبل الحفظ.',
  },
  {
    q: 'هل التجربة مجانية وبدون بطاقة؟',
    a: 'نعم، الدخول التجريبي مجاني تماماً من متصفح الجوال دون تنزيل أو خصم أي مبلغ.',
  },
];

const TOP_DISCOUNT = maxSavingsPercent();

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartDemo,
  onSelectPlan,
  onTryPlan,
  onOpenLogin,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const [previewTab, setPreviewTab] = useState<'admin' | 'resident'>('admin');
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowIntro(false), 2600);
    return () => window.clearTimeout(timer);
  }, []);

  // Pointer-driven 3D spring tilt for the interactive preview stage
  const stageRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 180, damping: 20 });
  const smoothY = useSpring(mouseY, { stiffness: 180, damping: 20 });
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-8, 8]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [8, -5]);

  const handleStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    mouseX.set((e.clientX - r.left) / r.width - 0.5);
    mouseY.set((e.clientY - r.top) / r.height - 0.5);
  };

  const handleStageLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePrimaryCta = (location: string) => {
    trackEvent('landing_cta_click', { location });
    onStartDemo();
  };

  const handleLoginClick = (location: string) => {
    trackEvent('landing_login_click', { location });
    onOpenLogin();
  };

  const handlePreviewTab = (tab: 'admin' | 'resident') => {
    setPreviewTab(tab);
    trackEvent('preview_tab_switch', { tab });
  };

  const handleCycleChange = (cycle: BillingCycle) => {
    setBillingCycle(cycle);
    trackEvent('billing_cycle_toggle', { cycle });
  };

  const handlePlanClick = (planId: string) => {
    trackEvent('plan_selected', { planId, cycle: billingCycle });
    onSelectPlan(planId, billingCycle);
  };

  const handleTryPlanClick = (planId: PlanId) => {
    trackEvent('plan_trial_click', { planId });
    onTryPlan(planId);
  };

  const handleFaqToggle = (index: number) => {
    const next = openFaqIndex === index ? null : index;
    setOpenFaqIndex(next);
    trackEvent('faq_toggled', { index, open: next !== null });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans overflow-x-hidden">
        {/* 0. Bright Daylight Cinematic Logo Entrance */}
        <AnimatePresence>
          {showIntro && (
            <motion.div
              key="cinematic-intro"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.03 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setShowIntro(false)}
              className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F8FAFC] cursor-pointer overflow-hidden"
              role="button"
              aria-label="تخطي المقدمة"
            >
              <motion.img
                src={heroBuildingImg}
                alt=""
                initial={{ scale: 1.08, opacity: 0.92 }}
                animate={{ scale: 1.0, opacity: 1 }}
                transition={{ duration: 2.6, ease: 'easeOut' }}
                className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
              />
              {/* Airy white frosted veil — bright, optimistic, razor-sharp logo contrast */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.72) 0%, rgba(248,250,252,0.58) 55%, rgba(241,245,249,0.82) 100%)',
                }}
              />

              <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.78, rotateY: -22 }}
                  animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="relative"
                >
                  <div
                    className="absolute -inset-6 rounded-full bg-blue-500/20 blur-2xl glow-breathe pointer-events-none"
                    aria-hidden="true"
                  />
                  <BrandMark size={92} className="relative drop-shadow-[0_18px_32px_rgba(37,99,235,0.32)]" />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-1.5"
                >
                  <div className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0F172A]">
                    صندوقي
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[#2563EB]">
                    إدارة العمارات وصناديق المباني بوضوح وشفافية
                  </div>
                </motion.div>

                <div className="w-40 h-1 rounded-full bg-[#E2E8F0] overflow-hidden mt-2">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 2.4, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full origin-right bg-gradient-to-l from-[#2563EB] to-[#0D9488]"
                  />
                </div>
              </div>

              <span className="absolute bottom-6 text-[11px] font-semibold text-[#475569]">
                اضغط في أي مكان للتخطي
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 1. Clean White Sticky Header */}
        <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-[#E2E8F0]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BrandMark size={32} />
              <span className="text-lg font-extrabold text-[#0F172A] tracking-tight">صندوقي</span>
            </button>

            <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#64748B]">
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                المميزات
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('pricing')}
                className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                الأسعار
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('faq')}
                className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                الأسئلة
              </button>
            </nav>

            <div className="hidden md:flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleLoginClick('header')}
                className="px-4 py-2 text-sm font-bold text-[#334155] hover:text-[#2563EB] rounded-xl hover:bg-[#F1F5F9] transition-colors whitespace-nowrap cursor-pointer"
              >
                دخول
              </button>
              <button
                type="button"
                onClick={() => handlePrimaryCta('header')}
                className="btn-3d px-4 py-2 text-sm font-bold rounded-xl whitespace-nowrap cursor-pointer"
              >
                جرّب مجاناً
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(v => !v)}
              aria-label="القائمة"
              className="md:hidden w-10 h-10 rounded-xl border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="md:hidden border-t border-[#E2E8F0] bg-white overflow-hidden"
              >
                <div className="p-4 space-y-2 text-sm font-bold text-[#334155]">
                  <button type="button" onClick={() => scrollToSection('features')} className="block w-full text-right py-2">المميزات</button>
                  <button type="button" onClick={() => scrollToSection('pricing')} className="block w-full text-right py-2">الأسعار</button>
                  <button type="button" onClick={() => scrollToSection('faq')} className="block w-full text-right py-2">الأسئلة</button>
                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleLoginClick('mobile_menu')}
                      className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] text-[#0F172A]"
                    >
                      دخول
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrimaryCta('mobile_menu')}
                      className="flex-1 py-2.5 rounded-xl bg-[#2563EB] text-white"
                    >
                      جرّب مجاناً
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* 2. Spacious Bright Daylight Hero */}
        <section className="relative min-h-[76vh] sm:min-h-[82vh] flex items-center justify-center px-4 sm:px-6 py-16 sm:py-24 overflow-hidden border-b border-[#E2E8F0]">
          <img
            src={heroBuildingImg}
            alt="مجمع سكني حديث في ضوء الصباح"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55 pointer-events-none"
          />
          {/* Luminous snow-white radial veil for uplifting Dribbble look & crisp contrast */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.88) 0%, rgba(248,250,252,0.80) 56%, rgba(248,250,252,0.94) 100%)',
            }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-b from-[#F8FAFC]/60 via-transparent to-[#F8FAFC] pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-[40%] grid-floor-3d opacity-70 pointer-events-none"
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
            className="relative z-10 max-w-4xl mx-auto text-center flex flex-col items-center gap-6 sm:gap-7"
          >
            <div className="inline-flex items-center gap-3">
              <BrandMark size={44} className="drop-shadow-[0_10px_22px_rgba(37,99,235,0.28)]" />
              <span className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                صندوقي
              </span>
            </div>

            <h1 className="text-[2rem] sm:text-5xl lg:text-[3.5rem] font-extrabold text-[#0F172A] leading-[1.3] sm:leading-[1.22] tracking-tight max-w-3xl text-balance">
              إدارة عماراتك واشتراكاتك
              <span className="block mt-2 sm:mt-3 text-[#2563EB]">
                بواجهة حديثة وإيصال واتساب فوري
              </span>
            </h1>

            <p className="text-sm sm:text-lg lg:text-xl text-[#475569] leading-[1.8] max-w-2xl">
              تابع إشغال الشقق والمحلات، التحصيل الشهري، المتأخرات، وطلبات الصيانة من شاشة واحدة واضحة مع بوابة خاصة لكل ساكن.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 sm:gap-4 w-full sm:w-auto pt-2">
              <motion.button
                type="button"
                onClick={() => handlePrimaryCta('hero')}
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                className="btn-3d shine-wrap font-bold text-sm sm:text-base min-h-[52px] sm:min-h-[54px] px-7 sm:px-9 rounded-2xl inline-flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
              >
                <span>جرّب الحساب مجاناً</span>
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </motion.button>
              <motion.button
                type="button"
                onClick={() => {
                  trackEvent('landing_cta_click', { location: 'hero_pricing_link' });
                  scrollToSection('pricing');
                }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="btn-ghost-3d text-sm sm:text-base font-bold min-h-[52px] sm:min-h-[54px] px-6 sm:px-7 rounded-2xl cursor-pointer whitespace-nowrap"
              >
                شاهد الأسعار
              </motion.button>
            </div>

            <p className="text-xs sm:text-sm text-[#64748B] font-medium pt-1">
              يعمل من الجوال دون تنزيل · استيراد Excel · بدون بطاقة ائتمان للتجربة
            </p>
          </motion.div>
        </section>

        {/* 2.5 Dedicated Spacious 3D Interactive Dribbble Dashboard Preview */}
        <section className="relative px-4 sm:px-6 py-14 sm:py-20 border-b border-[#E2E8F0] bg-[#F8FAFC] overflow-hidden">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-10 sm:mb-12 space-y-2">
              <h2 className="text-xl sm:text-3xl font-extrabold text-[#0F172A]">
                معاينة تفاعلية للوحة المدير وبوابة الساكن
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B]">
                حرّك المؤشر أو بدّل بين التبويبين لمشاهدة كيف يعمل النظام بوضوح.
              </p>
            </div>

            <div
              ref={stageRef}
              onPointerMove={handleStageMove}
              onPointerLeave={handleStageLeave}
              className="scene-3d relative mx-auto max-w-3xl"
            >
              <motion.div
                initial={{ opacity: 0, y: 20, rotateX: 8 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                style={{ rotateX, rotateY }}
                className="preserve-3d relative"
              >
                {/* Floating Z-Depth Occupancy Badge (well outside frame) */}
                <div
                  className="hidden xl:block absolute -left-44 top-12 z-30 float-3d pointer-events-none"
                  style={{ transform: 'translateZ(40px)' }}
                >
                  <div className="card-3d px-4 py-3 w-36">
                    <div className="text-[11px] text-[#64748B] font-semibold">نسبة الإشغال</div>
                    <div className="text-xl font-extrabold text-[#0D9488] tabular-nums leading-tight">92%</div>
                    <div className="mt-2 h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div className="h-full w-[92%] rounded-full bg-[#0D9488]" />
                    </div>
                  </div>
                </div>

                {/* Floating Z-Depth Receipt Badge (well outside frame) */}
                <div
                  className="hidden xl:flex absolute -right-52 bottom-10 z-30 float-3d-slow card-3d px-3.5 py-2.5 items-center gap-2.5 pointer-events-none"
                  style={{ transform: 'translateZ(48px)' }}
                >
                  <div className="w-8 h-8 rounded-xl icon-3d flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="text-[11px] leading-tight">
                    <div className="text-[#64748B] font-semibold">إيصال واتساب</div>
                    <div className="font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap">
                      <bdi dir="ltr">₪150</bdi> · تم الإرسال
                    </div>
                  </div>
                </div>

                {/* Bright White Preview Window */}
                <div className="card-3d overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E2E8F0]">
                      {(['admin', 'resident'] as const).map(tab => {
                        const active = previewTab === tab;
                        return (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => handlePreviewTab(tab)}
                            className={`relative px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              active ? 'text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="previewTabPill"
                                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                                className="absolute inset-0 bg-[#2563EB] rounded-lg"
                              />
                            )}
                            <span className="relative z-10">
                              {tab === 'admin' ? 'لوحة المدير' : 'بوابة الساكن'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-[11px] text-[#64748B] font-semibold">بيانات توضيحية</span>
                  </div>

                  <div className="p-4 sm:p-6 bg-white">
                    <AnimatePresence mode="wait">
                      {previewTab === 'admin' ? (
                        <motion.div
                          key="admin"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.22 }}
                          className="space-y-4"
                        >
                          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
                            <div className="flex items-center gap-2.5">
                              <div className="w-10 h-10 rounded-xl icon-3d flex items-center justify-center shrink-0">
                                <Building2 className="w-5 h-5" />
                              </div>
                              <div>
                                <div className="text-sm font-extrabold text-[#0F172A]">برج الياسمين السكني</div>
                                <div className="text-xs text-[#64748B]">12 شقة · 4 محلات · <bdi dir="ltr">₪150</bdi></div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handlePrimaryCta('preview')}
                              className="text-xs font-bold px-3.5 py-2 rounded-xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                            >
                              + تسجيل دفعة
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {[
                              { label: 'الإشغال', val: '92%', cls: 'text-[#0D9488]' },
                              { label: 'المحصّل', val: '₪14,250', cls: 'text-[#166534]' },
                              { label: 'المتأخرات', val: '₪4,350', cls: 'text-[#991B1B]' },
                              { label: 'الصندوق', val: '₪8,950', cls: 'text-[#2563EB]' },
                            ].map(k => (
                              <div key={k.label} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
                                <div className="text-[11px] font-semibold text-[#64748B]">{k.label}</div>
                                <div className={`text-base font-extrabold tabular-nums mt-0.5 ${k.cls}`}>
                                  <bdi dir="ltr">{k.val}</bdi>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0] text-xs">
                            {[
                              { unit: 'ش 4', name: 'خالد عبد الرحمن', method: 'نقداً', amount: '₪150', badge: 'مدفوع', badgeCls: 'bg-[#DCFCE7] text-[#166534]' },
                              { unit: 'م 1', name: 'صيدلية النور', method: 'تحويل بنكي', amount: '₪300', badge: 'مدفوع', badgeCls: 'bg-[#DCFCE7] text-[#166534]' },
                            ].map(r => (
                              <div key={r.unit} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#0F172A] shrink-0">
                                    {r.unit}
                                  </span>
                                  <span className="font-bold text-[#0F172A] truncate">{r.name}</span>
                                  <span className="hidden sm:inline text-[11px] text-[#64748B]">{r.method}</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.badgeCls}`}>{r.badge}</span>
                                  <span className="font-extrabold text-[#0F172A] tabular-nums">
                                    <bdi dir="ltr">{r.amount}</bdi>
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="resident"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.22 }}
                          className="space-y-4"
                        >
                          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
                            <div className="flex items-center gap-2.5">
                              <div className="w-10 h-10 rounded-xl icon-3d-teal flex items-center justify-center shrink-0">
                                <ShieldCheck className="w-5 h-5" />
                              </div>
                              <div>
                                <div className="text-sm font-extrabold text-[#0F172A]">خالد عبد الرحمن</div>
                                <div className="text-xs text-[#64748B]">شقة 4 · برج الياسمين السكني</div>
                              </div>
                            </div>
                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#DCFCE7] text-[#166534]">
                              الحساب مسدّد
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2.5">
                            {[
                              { label: 'الاشتراك', val: '₪150', cls: 'text-[#0F172A]' },
                              { label: 'المدفوع', val: '₪450', cls: 'text-[#166534]' },
                              { label: 'المتبقي', val: '₪0', cls: 'text-[#0D9488]' },
                            ].map(k => (
                              <div key={k.label} className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
                                <div className="text-[11px] font-semibold text-[#64748B]">{k.label}</div>
                                <div className={`text-base font-extrabold tabular-nums mt-0.5 ${k.cls}`}>
                                  <bdi dir="ltr">{k.val}</bdi>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-[#475569]">
                            <Lock className="w-4 h-4 text-[#2563EB] shrink-0" />
                            <span>يرى الساكن إيصالاته ورصيده فقط، بخصوصية تامة عن باقي الشقق.</span>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 3. Compact 4-Card Features Grid */}
        <section id="features" className="px-4 sm:px-6 py-12 sm:py-16 border-b border-[#E2E8F0] bg-white">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] mb-6 sm:mb-8">
              كل ما تحتاجه العمارة في مكان واحد
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {CORE_FEATURES.map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <motion.div
                    key={feat.num}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ delay: idx * 0.06, duration: 0.35 }}
                    className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[16px] p-5 lift-3d space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#64748B] tabular-nums">{feat.num}</span>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${feat.tone === 'teal' ? 'icon-3d-teal' : 'icon-3d'}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#0F172A]">{feat.title}</h3>
                    <p className="text-xs text-[#64748B] leading-relaxed">{feat.desc}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Compact 3-Card Pricing Section */}
        <section id="pricing" className="px-4 sm:px-6 py-12 sm:py-16 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
                  خطط أسعار واضحة حسب حجم عمارتك
                </h2>
                <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                  ابدأ بما تحتاجه اليوم، وترقَّ في أي وقت لفتح المزيد من الوحدات والمزايا المتقدمة.
                </p>
              </div>

              <div className="inline-flex items-center self-start sm:self-auto bg-white border border-[#E2E8F0] p-1 rounded-xl text-xs font-bold shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                {(['monthly', 'yearly'] as const).map(cycle => {
                  const active = billingCycle === cycle;
                  return (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => handleCycleChange(cycle)}
                      className={`relative px-4 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        active ? 'text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="billingTogglePill"
                          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          className="absolute inset-0 bg-[#2563EB] rounded-lg"
                        />
                      )}
                      <span className="relative z-10">
                        {cycle === 'monthly' ? 'دفع شهري' : `سنوي (وفّر حتى ${TOP_DISCOUNT}%)`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              {PLANS.map(plan => {
                const isPro = Boolean(plan.highlighted);
                const displayPrice = priceFor(plan, billingCycle);
                const saveAmt = annualSavings(plan);
                const savePct = savingsPercent(plan);
                return (
                  <div
                    key={plan.id}
                    className={`rounded-[16px] p-6 flex flex-col justify-between transition-all ${
                      isPro ? 'card-3d-amber' : 'saas-card saas-card-interactive'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-xs font-bold text-[#2563EB]">{plan.label}</span>
                        {isPro && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8]">
                            الأكثر طلباً
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg font-extrabold text-[#0F172A]">{plan.title}</h3>

                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-3xl font-extrabold text-[#0F172A] tabular-nums">
                          <bdi dir="ltr">{plan.currency}{displayPrice}</bdi>
                        </span>
                        <span className="text-xs text-[#64748B] font-semibold">/ شهر</span>
                        {billingCycle === 'yearly' && (
                          <span className="text-xs text-[#94A3B8] line-through tabular-nums">
                            <bdi dir="ltr">{plan.currency}{plan.monthly}</bdi>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#0D9488] font-semibold mt-1.5 min-h-[18px]">
                        {billingCycle === 'yearly' ? (
                          <>
                            تُدفع <bdi dir="ltr">{plan.currency}{annualTotal(plan)}</bdi> سنوياً — توفر <bdi dir="ltr">{plan.currency}{saveAmt}</bdi> ({savePct}%)
                          </>
                        ) : (
                          'إمكانية التبديل للدفع السنوي في أي وقت'
                        )}
                      </p>

                      <div className="mt-5 pt-4 border-t border-[#E2E8F0] space-y-2.5 text-xs">
                        {plan.includesPrefix && (
                          <p className="font-bold text-[#0F172A]">{plan.includesPrefix}</p>
                        )}
                        <ul className="space-y-2.5 text-[#334155]">
                          {plan.features.map(f => (
                            <li key={f} className="flex items-start gap-2">
                              <Check className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                        {plan.excluded && plan.excluded.length > 0 && (
                          <ul className="pt-2 space-y-2 text-[#94A3B8]">
                            {plan.excluded.map(item => (
                              <li key={item} className="flex items-start gap-2">
                                <Minus className="w-4 h-4 text-[#CBD5E1] shrink-0 mt-0.5" />
                                <span className="line-through decoration-[#CBD5E1]">{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 space-y-2">
                      <button
                        type="button"
                        onClick={() => handlePlanClick(plan.id)}
                        className={`w-full min-h-[46px] rounded-xl text-sm font-bold transition-all cursor-pointer ${
                          isPro
                            ? 'btn-3d'
                            : 'bg-[#EFF6FF] text-[#2563EB] hover:bg-[#2563EB] hover:text-white'
                        }`}
                      >
                        {plan.ctaLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTryPlanClick(plan.id)}
                        className="w-full min-h-[40px] rounded-xl text-xs font-bold border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] hover:border-[#2563EB] text-[#334155] hover:text-[#2563EB] transition-colors cursor-pointer"
                      >
                        {plan.trialLabel}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Compact Plan Comparison Matrix */}
            <div className="mt-8 bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E8F0]">
                <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                  مقارنة سريعة بين الباقات
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-3 px-4 font-bold whitespace-nowrap">الميزة</th>
                      <th className="py-3 px-4 font-bold text-center whitespace-nowrap">الأساسية</th>
                      <th className="py-3 px-4 font-bold text-center whitespace-nowrap text-[#2563EB] bg-[#EFF6FF]/60">المتقدمة</th>
                      <th className="py-3 px-4 font-bold text-center whitespace-nowrap">الشركات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {PLAN_COMPARISON.map(row => (
                      <tr key={row.label} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">{row.label}</td>
                        {(['basic', 'pro', 'business'] as const).map(tier => {
                          const val = row[tier];
                          return (
                            <td
                              key={tier}
                              className={`py-3 px-4 text-center whitespace-nowrap tabular-nums ${
                                tier === 'pro' ? 'bg-[#EFF6FF]/35 font-bold text-[#0F172A]' : 'text-[#475569]'
                              }`}
                            >
                              {val === true ? (
                                <Check className="w-4 h-4 text-[#0D9488] mx-auto" aria-label="متاح" />
                              ) : val === false ? (
                                <Minus className="w-4 h-4 text-[#CBD5E1] mx-auto" aria-label="غير متاح" />
                              ) : (
                                <span className="font-bold text-[#0F172A]">{val}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* 5. FAQ + Bright CTA Banner + Footer */}
        <section id="faq" className="px-4 sm:px-6 py-12 sm:py-16 bg-white">
          <div className="max-w-4xl mx-auto space-y-12">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] mb-5 text-center">
                الأسئلة الشائعة
              </h2>
              <div className="saas-card overflow-hidden divide-y divide-[#E2E8F0]">
                {FAQS.map((item, idx) => {
                  const open = openFaqIndex === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        onClick={() => handleFaqToggle(idx)}
                        className="w-full min-h-[52px] px-5 py-3.5 text-right flex items-center justify-between gap-3 text-sm font-bold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                      >
                        <span>{item.q}</span>
                        <ChevronDown className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${open ? 'rotate-180 text-[#2563EB]' : ''}`} />
                      </button>
                      <AnimatePresence>
                        {open && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-[#475569] leading-relaxed bg-[#F8FAFC] border-t border-[#E2E8F0]">
                              {item.a}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bright Royal Blue CTA Card */}
            <div className="rounded-[20px] bg-gradient-to-l from-[#2563EB] to-[#0D9488] p-7 sm:p-10 text-white text-center shadow-[0_20px_40px_-18px_rgba(37,99,235,0.45)] space-y-5">
              <div className="space-y-2 max-w-xl mx-auto">
                <h2 className="text-xl sm:text-2xl font-extrabold">
                  جرّب صندوقي على عمارتك اليوم
                </h2>
                <p className="text-xs sm:text-sm text-blue-50 leading-relaxed">
                  افتح لوحة المدير وبوابة الساكن الآن بدون بطاقة ائتمان، واختبر تسجيل الدفعات وإيصالات واتساب بنفسك.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handlePrimaryCta('bottom_cta')}
                  className="w-full sm:w-auto min-h-[48px] px-7 bg-white text-[#2563EB] hover:bg-blue-50 font-extrabold rounded-xl text-sm transition-colors cursor-pointer"
                >
                  ابدأ التجربة المجانية
                </button>
                <button
                  type="button"
                  onClick={() => handleLoginClick('bottom_cta')}
                  className="w-full sm:w-auto min-h-[48px] px-6 border border-white/40 hover:bg-white/10 text-white font-bold rounded-xl text-sm transition-colors cursor-pointer"
                >
                  دخول
                </button>
              </div>
            </div>
          </div>
        </section>

        <footer className="mt-auto bg-[#F8FAFC] border-t border-[#E2E8F0] px-4 sm:px-6 py-5 text-xs text-[#64748B]">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BrandMark size={24} />
              <span className="font-extrabold text-[#0F172A]">صندوقي</span>
            </div>
            <div className="flex items-center gap-5 font-semibold">
              <button type="button" onClick={() => scrollToSection('features')} className="hover:text-[#2563EB] cursor-pointer">المميزات</button>
              <button type="button" onClick={() => scrollToSection('pricing')} className="hover:text-[#2563EB] cursor-pointer">الأسعار</button>
              <button type="button" onClick={() => handleLoginClick('footer')} className="hover:text-[#2563EB] cursor-pointer">تسجيل الدخول</button>
            </div>
            <span>© 2027 صندوقي</span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
};
