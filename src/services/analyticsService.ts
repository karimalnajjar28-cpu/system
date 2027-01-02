// Lightweight client-side conversion funnel tracker.
// Buffers events in memory and forwards to window.dataLayer when GTM/GA4 is mounted.
// No external requests or visible UI telemetry are emitted.

export type FunnelEventName =
  | 'landing_cta_click'
  | 'landing_login_click'
  | 'preview_tab_switch'
  | 'billing_cycle_toggle'
  | 'plan_selected'
  | 'plan_trial_click'
  | 'faq_toggled'
  | 'checkout_started'
  | 'checkout_cycle_changed'
  | 'checkout_payment_method_selected'
  | 'checkout_validation_error'
  | 'checkout_completed';

export interface FunnelEvent {
  name: FunnelEventName;
  timestamp: string;
  props?: Record<string, string | number | boolean>;
}

const MAX_BUFFER_SIZE = 100;

declare global {
  interface Window {
    __sandoqiEvents?: FunnelEvent[];
    dataLayer?: Array<Record<string, unknown>>;
  }
}

export function trackEvent(
  name: FunnelEventName,
  props?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;

  const entry: FunnelEvent = {
    name,
    timestamp: new Date().toISOString(),
    ...(props ? { props } : {}),
  };

  if (!Array.isArray(window.__sandoqiEvents)) {
    window.__sandoqiEvents = [];
  }
  window.__sandoqiEvents.push(entry);
  if (window.__sandoqiEvents.length > MAX_BUFFER_SIZE) {
    window.__sandoqiEvents.shift();
  }

  if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push({ event: name, ...(props ?? {}) });
  }
}

export function getTrackedEvents(): FunnelEvent[] {
  if (typeof window === 'undefined' || !Array.isArray(window.__sandoqiEvents)) {
    return [];
  }
  return [...window.__sandoqiEvents];
}
