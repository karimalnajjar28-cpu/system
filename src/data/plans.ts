// خطط الأسعار والصلاحيات: عدّل الأرقام والميزات هنا فقط وستنعكس على صفحة الأسعار وصفحة الدفع ولوحة التحكم.
// الأسعار بالشيكل. monthly = السعر الشهري، yearly = السعر الشهري عند الدفع السنوي.
export type BillingCycle = 'monthly' | 'yearly';

export interface Plan {
  id: 'basic' | 'pro' | 'business';
  label: string;          // اسم الفئة الصغير
  title: string;          // اسم الباقة
  desc: string;
  currency: string;       // رمز العملة
  monthly: number;        // السعر الشهري
  yearly: number;         // السعر الشهري عند الدفع السنوي
  highlighted?: boolean;
  includesPrefix?: string;
  features: string[];
  excluded?: string[];
  ctaLabel: string;
  trialLabel: string;
}

export const PLANS: Plan[] = [
  {
    id: 'basic',
    label: 'الأساسية',
    title: 'عمارة صغيرة',
    desc: 'إدارة يومية بسيطة لمبنى واحد حتى 8 وحدات',
    currency: '₪',
    monthly: 30,
    yearly: 20,
    features: [
      'مبنى واحد — حتى 8 وحدات (شقق أو محلات)',
      'تسجيل الدفعات والمصاريف والمتأخرات',
      'إيصالات WhatsApp وتقارير للطباعة',
      'بوابة خاصة ومعزولة لكل ساكن',
    ],
    excluded: [
      'التذكير التلقائي عبر واتساب للمتأخرين',
      'استيراد ملفات Excel وسجل التدقيق',
      'مساعد الصندوق الذكي وشعار الإيصالات',
    ],
    ctaLabel: 'اختر الباقة الأساسية',
    trialLabel: 'جرّب الباقة الأساسية',
  },
  {
    id: 'pro',
    label: 'المتقدمة',
    title: 'مبنى متوسط أو برج',
    desc: 'تحصيل تلقائي بواتساب ورفع Excel لمبنى حتى 16 وحدة',
    currency: '₪',
    monthly: 60,
    yearly: 30,
    highlighted: true,
    includesPrefix: 'كل مزايا الأساسية، بالإضافة إلى:',
    features: [
      'حتى 16 وحدة في المبنى الواحد',
      'التذكير التلقائي عبر واتساب للمتأخرين مع جدولة وقوالب',
      'استيراد ملفات Excel (.xlsx / .csv) وفحص التكرار',
      'سجل التدقيق والحركات المالية الكامل (Audit)',
    ],
    excluded: [
      'إدارة مبانٍ متعددة',
      'شعار المبنى المخصّص ومساعد الصندوق الذكي',
    ],
    ctaLabel: 'اشترك في الباقة المتقدمة',
    trialLabel: 'جرّب الباقة المتقدمة',
  },
  {
    id: 'business',
    label: 'الشركات',
    title: 'إدارة مبانٍ متعددة',
    desc: 'للملاك وشركات إدارة الأملاك والمجمعات السكنية',
    currency: '₪',
    monthly: 100,
    yearly: 36,
    includesPrefix: 'كل مزايا المتقدمة، بالإضافة إلى:',
    features: [
      'مبانٍ متعددة — حتى 100 وحدة لكل مبنى',
      'تخصيص شعار المبنى على الإيصالات والتقارير',
      'مساعد الصندوق الذكي للإجابة والتحليل الفوري',
      'حسابات وصناديق وتقارير منفصلة لكل مبنى',
    ],
    ctaLabel: 'اشترك في باقة الشركات',
    trialLabel: 'جرّب باقة الشركات',
  },
];

export interface ComparisonRow {
  label: string;
  basic: string | boolean;
  pro: string | boolean;
  business: string | boolean;
}

export const PLAN_COMPARISON: ComparisonRow[] = [
  { label: 'عدد المباني', basic: 'مبنى واحد', pro: 'مبنى واحد', business: 'غير محدود' },
  { label: 'الحد الأقصى للوحدات', basic: '8 وحدات', pro: '16 وحدة', business: '100 / مبنى' },
  { label: 'الدفعات والمصاريف والمتأخرات', basic: true, pro: true, business: true },
  { label: 'إيصالات WhatsApp والطباعة', basic: true, pro: true, business: true },
  { label: 'بوابة معزولة لكل ساكن', basic: true, pro: true, business: true },
  { label: 'التذكير التلقائي عبر واتساب للمتأخرين', basic: false, pro: true, business: true },
  { label: 'استيراد ملفات Excel', basic: false, pro: true, business: true },
  { label: 'سجل التدقيق والحركات (Audit)', basic: false, pro: true, business: true },
  { label: 'شعار المبنى على الإيصالات', basic: false, pro: false, business: true },
  { label: 'مساعد الصندوق الذكي', basic: false, pro: false, business: true },
];

export const getPlan = (id: string): Plan | undefined => PLANS.find(p => p.id === id);

export const priceFor = (plan: Plan, cycle: BillingCycle): number =>
  cycle === 'yearly' ? plan.yearly : plan.monthly;

export const annualTotal = (plan: Plan): number => plan.yearly * 12;

export const annualSavings = (plan: Plan): number => (plan.monthly - plan.yearly) * 12;

export const savingsPercent = (plan: Plan): number =>
  Math.round(((plan.monthly - plan.yearly) / plan.monthly) * 100);

export const maxSavingsPercent = (): number =>
  Math.max(...PLANS.map(savingsPercent));

// ---------- الصلاحيات حسب الباقة (مرتبطة فعلياً بلوحة التحكم) ----------
export type PlanId = Plan['id'];

export interface Entitlements {
  maxUnits: number;              // الحد الأقصى للوحدات (شقق ومحلات) في المبنى
  multiBuilding: boolean;        // إضافة أكثر من مبنى
  autoWhatsAppReminders: boolean;// التذكير التلقائي عبر واتساب للمتأخرين
  excelImport: boolean;          // استيراد Excel
  auditLog: boolean;             // سجل التدقيق والحركات
  assistant: boolean;            // مساعد الصندوق الذكي
  receiptLogo: boolean;          // شعار المبنى على الإيصالات
}

export const ENTITLEMENTS: Record<PlanId, Entitlements> = {
  basic: {
    maxUnits: 8,
    multiBuilding: false,
    autoWhatsAppReminders: false,
    excelImport: false,
    auditLog: false,
    assistant: false,
    receiptLogo: false,
  },
  pro: {
    maxUnits: 16,
    multiBuilding: false,
    autoWhatsAppReminders: true,
    excelImport: true,
    auditLog: true,
    assistant: false,
    receiptLogo: false,
  },
  business: {
    maxUnits: 100,
    multiBuilding: true,
    autoWhatsAppReminders: true,
    excelImport: true,
    auditLog: true,
    assistant: true,
    receiptLogo: true,
  },
};

export const PLAN_LABEL: Record<PlanId, string> = {
  basic: 'الأساسية',
  pro: 'المتقدمة',
  business: 'الشركات',
};
