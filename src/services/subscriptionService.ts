import { BillingCycle, Entitlements, ENTITLEMENTS, PlanId } from '../data/plans';

export interface Subscription {
  planId: PlanId;
  cycle: BillingCycle;
  orderId: string;
  activatedAt: string;
}

const KEY = 'sandoqi_subscription_v1';

/**
 * يحفظ الباقة بعد الدفع. إذا ما في اشتراك محفوظ (تجربة/عرض)،
 * يعطي كامل الصلاحيات حتى تبقى بيانات العرض التجريبي متاحة.
 */
export const subscriptionService = {
  get(): Subscription | null {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Subscription) : null;
    } catch {
      return null;
    }
  },

  activate(planId: PlanId, cycle: BillingCycle, orderId: string): void {
    const sub: Subscription = { planId, cycle, orderId, activatedAt: new Date().toISOString() };
    try {
      localStorage.setItem(KEY, JSON.stringify(sub));
    } catch (e) {
      console.error(e);
    }
  },

  planId(): PlanId {
    return this.get()?.planId ?? 'business';
  },

  entitlements(): Entitlements {
    return ENTITLEMENTS[this.planId()];
  },
};
