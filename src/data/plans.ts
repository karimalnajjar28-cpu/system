// خطط الأسعار: عدّل الأرقام هنا فقط وستنعكس على صفحة الأسعار وصفحة الدفع.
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
  features: string[];
  ctaLabel: string;
}

export const PLANS: Plan[] = [
  {
    id: 'basic',
    label: 'الأساسية',
    title: 'عمارة صغيرة',
    desc: 'مبنى واحد حتى 8 وحدات (شقق أو محلات)',
    currency: '₪',
    monthly: 30,
    yearly: 20,
    features: [
      'مبنى واحد — حتى 8 وحدات',
      'تسجيل الدفعات والمصاريف والمتأخرات',
      'إيصالات WhatsApp وتقارير للطباعة',
      'استيراد ملفات Excel وسجل التدقيق',
      'بوابة خاصة ومعزولة لكل ساكن',
    ],
    ctaLabel: 'اختر الباقة الأساسية',
  },
  {
    id: 'pro',
    label: 'المتقدمة',
    title: 'مبنى متوسط أو برج',
    desc: 'مبنى واحد حتى 16 وحدة مع نفس السهولة',
    currency: '₪',
    monthly: 60,
    yearly: 30,
    highlighted: true,
    features: [
      'مبنى واحد — حتى 16 وحدة',
      'تسجيل الدفعات والمصاريف والمتأخرات',
      'إيصالات WhatsApp وتقارير للطباعة',
      'استيراد ملفات Excel وسجل التدقيق',
      'بوابة خاصة ومعزولة لكل ساكن',
    ],
    ctaLabel: 'اشترك في الباقة المتقدمة',
  },
  {
    id: 'business',
    label: 'الشركات',
    title: 'إدارة مبانٍ متعددة',
    desc: 'للملاك وشركات إدارة الأملاك والمجمعات',
    currency: '₪',
    monthly: 100,
    yearly: 36,
    features: [
      'مبانٍ متعددة — حتى 100 وحدة لكل مبنى',
      'تخصيص شعار المبنى على الإيصالات',
      'حسابات وتقارير منفصلة لكل مبنى',
      'استيراد ملفات Excel وسجل التدقيق',
      'بوابة خاصة ومعزولة لكل ساكن',
    ],
    ctaLabel: 'اشترك في باقة الشركات',
  },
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

// ---------- الصلاحيات حسب الباقة ----------
export type PlanId = Plan['id'];

export interface Entitlements {
  maxUnits: number;          // الحد الأقصى للوحدات (شقق ومحلات) في المبنى
  multiBuilding: boolean;    // إضافة أكثر من مبنى
  excelImport: boolean;      // استيراد Excel
  auditLog: boolean;         // سجل التدقيق والحركات
  assistant: boolean;        // مساعد الصندوق الذكي
  receiptLogo: boolean;      // شعار المبنى على الإيصالات
}

// كل الميزات متاحة في كل الباقات. الفرق: عدد الوحدات، وأكثر من مبنى، والشعار.
export const ENTITLEMENTS: Record<PlanId, Entitlements> = {
  basic: {
    maxUnits: 8,
    multiBuilding: false,
    excelImport: true,
    auditLog: true,
    assistant: true,
    receiptLogo: false,
  },
  pro: {
    maxUnits: 16,
    multiBuilding: false,
    excelImport: true,
    auditLog: true,
    assistant: true,
    receiptLogo: false,
  },
  business: {
    maxUnits: 100,
    multiBuilding: true,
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
