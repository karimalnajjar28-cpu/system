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
    label: 'الباقة الأساسية',
    title: 'المباني الصغيرة',
    desc: 'للعمارات الصغيرة حتى 8 وحدات',
    currency: '₪',
    monthly: 30,
    yearly: 20,
    features: [
      'حتى 8 وحدات (شقق ومحلات)',
      'كل الميزات مشمولة',
      'تسجيل الدفعات والمصاريف',
      'إرسال الإيصالات عبر WhatsApp',
      'استيراد Excel وسجل التدقيق',
      'بوابة الساكن الفردية',
    ],
    ctaLabel: 'ابدأ التجربة مجاناً',
  },
  {
    id: 'pro',
    label: 'الباقة المتقدمة',
    title: 'المجمعات والأبراج',
    desc: 'للأبراج والمجمعات حتى 16 وحدة',
    currency: '₪',
    monthly: 60,
    yearly: 30,
    highlighted: true,
    features: [
      'حتى 16 وحدة للمبنى',
      'كل الميزات مشمولة',
      'استيراد ذكي وفوري من Excel',
      'تقارير مالية وتفقيط المبالغ بالعربية',
      'مساعد الصندوق الذكي للإحصاءات',
      'سجل التدقيق والحركات (Audit Log)',
    ],
    ctaLabel: 'ابدأ الآن مع الباقة المتقدمة',
  },
  {
    id: 'business',
    label: 'باقة الشركات',
    title: 'إدارة الأملاك',
    desc: 'للشركات وأصحاب المباني المتعددة',
    currency: '₪',
    monthly: 100,
    yearly: 36,
    features: [
      'حتى 100 وحدة لكل مبنى',
      'كل الميزات مشمولة',
      'إدارة مبانٍ ومجمعات متعددة',
      'حسابات وفصول مالية منفصلة',
      'تخصيص شعار المبنى على الإيصالات',
      'دعم فني مخصص وأولوية في التحديثات',
    ],
    ctaLabel: 'تواصل معنا للشركات',
  },
];

export const getPlan = (id: string): Plan | undefined => PLANS.find(p => p.id === id);

export const priceFor = (plan: Plan, cycle: BillingCycle): number =>
  cycle === 'yearly' ? plan.yearly : plan.monthly;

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
