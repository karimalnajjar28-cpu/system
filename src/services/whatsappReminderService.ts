import { Account, Building } from '../types';
import { formatCurrency } from './financialService';

export interface ReminderSettings {
  enabled: boolean;
  triggerDay: number;       // يوم الشهر لبدء التذكير التلقائي (1-28)
  repeatEveryDays: number;  // تكرار التذكير كل كم يوم (3، 5، 7، 14)
  sendTime: string;         // "10:00"
  template: string;
}

export interface ReminderLog {
  id: string;
  buildingId: string;
  accountId: string;
  residentName: string;
  unitNumber: string;
  phone: string;
  amount: number;
  message: string;
  sentAt: string; // ISO string
  mode: 'manual' | 'auto_batch';
}

const SETTINGS_KEY = 'sandoqi_wa_reminder_settings_v1';
const LOGS_KEY = 'sandoqi_wa_reminder_logs_v1';

export const DEFAULT_REMINDER_TEMPLATE =
  'مرحباً {name}، نود تذكيركم بوجود مبلغ مستحق قدره {amount} لصندوق {building} ({unit}) عن الفترة الحالية ({month}). نرجو المبادرة بالسداد في أقرب وقت، مع خالص الشكر والتقدير.';

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  triggerDay: 5,
  repeatEveryDays: 5,
  sendTime: '10:00',
  template: DEFAULT_REMINDER_TEMPLATE,
};

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) {
    // محلي فلسطيني/عربي (مثال 0599123456 -> 970599123456)
    return `970${digits.slice(1)}`;
  }
  return digits;
}

export function renderReminderMessage(
  template: string,
  params: {
    account: Account;
    building: Building;
    amount: number;
    monthLabel?: string;
  }
): string {
  const currency = params.building.currency || '₪';
  const monthLabel =
    params.monthLabel ||
    new Date().toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
  return template
    .replaceAll('{name}', params.account.name)
    .replaceAll('{unit}', params.account.unitNumber)
    .replaceAll('{building}', params.building.name)
    .replaceAll('{amount}', formatCurrency(params.amount, currency))
    .replaceAll('{month}', monthLabel)
    .replaceAll('{phone}', params.building.whatsappNumber || params.building.contactPhone || '');
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;
}

export const whatsappReminderService = {
  getSettings(buildingId: string): ReminderSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, ReminderSettings>) : {};
      return { ...DEFAULT_REMINDER_SETTINGS, ...(map[buildingId] || {}) };
    } catch {
      return { ...DEFAULT_REMINDER_SETTINGS };
    }
  },

  saveSettings(buildingId: string, settings: ReminderSettings): void {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, ReminderSettings>) : {};
      map[buildingId] = settings;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(map));
    } catch (e) {
      console.error(e);
    }
  },

  getLogs(buildingId?: string): ReminderLog[] {
    try {
      const raw = localStorage.getItem(LOGS_KEY);
      const list = raw ? (JSON.parse(raw) as ReminderLog[]) : [];
      return buildingId ? list.filter(l => l.buildingId === buildingId) : list;
    } catch {
      return [];
    }
  },

  addLog(entry: Omit<ReminderLog, 'id' | 'sentAt'>): ReminderLog {
    const log: ReminderLog = {
      ...entry,
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sentAt: new Date().toISOString(),
    };
    try {
      const all = this.getLogs();
      const next = [log, ...all].slice(0, 120);
      localStorage.setItem(LOGS_KEY, JSON.stringify(next));
    } catch (e) {
      console.error(e);
    }
    return log;
  },

  wasRemindedToday(buildingId: string, accountId: string): boolean {
    const today = new Date().toISOString().slice(0, 10);
    return this.getLogs(buildingId).some(
      l => l.accountId === accountId && l.sentAt.slice(0, 10) === today
    );
  },

  getLastReminder(buildingId: string, accountId: string): ReminderLog | undefined {
    return this.getLogs(buildingId).find(l => l.accountId === accountId);
  },
};
