import { Building, Unit, Account, Payment, Expense, AuditLog } from '../types';

/**
 * تحويل بين شكل البيانات في التطبيق (camelCase) وأعمدة جداول Supabase (snake_case).
 * كل جدول له دالة toRow (للكتابة) ودالة fromRow (للقراءة).
 * الحقول الاختيارية تُرسل null عند الكتابة لتُمسح فعلاً في قاعدة البيانات.
 */

type Row = Record<string, any>;

const num = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const opt = <T>(v: T | null | undefined): T | undefined => (v === null || v === undefined ? undefined : v);

// ---- buildings ----
export const buildingToRow = (b: Building): Row => ({
  id: b.id,
  name: b.name,
  address: b.address ?? null,
  floors: b.floors ?? null,
  apartment_count: b.apartmentCount ?? null,
  shop_count: b.shopCount ?? null,
  default_subscription: b.defaultSubscription ?? null,
  currency: b.currency ?? null,
  contact_phone: b.contactPhone ?? null,
  whatsapp_number: b.whatsappNumber ?? null,
  logo: b.logo ?? null,
  notes: b.notes ?? null,
});
export const buildingFromRow = (r: Row): Building => ({
  id: r.id,
  name: r.name,
  address: r.address ?? '',
  floors: num(r.floors),
  apartmentCount: num(r.apartment_count),
  shopCount: num(r.shop_count),
  defaultSubscription: num(r.default_subscription),
  currency: r.currency ?? '₪',
  contactPhone: r.contact_phone ?? '',
  whatsappNumber: r.whatsapp_number ?? '',
  logo: opt(r.logo),
  notes: opt(r.notes),
  createdAt: r.created_at ? String(r.created_at).slice(0, 10) : '',
});

// ---- units ----
export const unitToRow = (u: Unit): Row => ({
  id: u.id,
  building_id: u.buildingId,
  unit_number: u.unitNumber,
  floor: u.floor,
  type: u.type,
  status: u.status,
  monthly_subscription: u.monthlySubscription ?? null,
  account_id: u.accountId ?? null,
  resident_name: u.residentName ?? null,
});
export const unitFromRow = (r: Row): Unit => ({
  id: r.id,
  buildingId: r.building_id,
  unitNumber: r.unit_number,
  floor: num(r.floor),
  type: r.type,
  status: r.status,
  monthlySubscription: num(r.monthly_subscription),
  accountId: opt(r.account_id),
  residentName: opt(r.resident_name),
});

// ---- accounts (no password column: login lives in Supabase Auth) ----
export const accountToRow = (a: Account): Row => ({
  id: a.id,
  building_id: a.buildingId,
  unit_id: a.unitId ?? null,
  unit_number: a.unitNumber ?? null,
  floor: a.floor ?? null,
  name: a.name,
  type: a.type,
  username: a.username,
  phone: a.phone ?? null,
  email: a.email ?? null,
  monthly_subscription: a.monthlySubscription ?? null,
  joined_date: a.joinedDate ?? null,
  notes: a.notes ?? null,
});
export const accountFromRow = (r: Row): Account => ({
  id: r.id,
  buildingId: r.building_id,
  unitId: r.unit_id ?? '',
  unitNumber: r.unit_number ?? '',
  floor: num(r.floor),
  name: r.name,
  type: r.type,
  username: r.username,
  phone: r.phone ?? '',
  email: opt(r.email),
  monthlySubscription: num(r.monthly_subscription),
  joinedDate: r.joined_date ?? '',
  notes: opt(r.notes),
});

// ---- payments ----
export const paymentToRow = (p: Payment): Row => ({
  id: p.id,
  building_id: p.buildingId,
  unit_id: p.unitId ?? null,
  account_id: p.accountId ?? null,
  resident_name: p.residentName ?? null,
  unit_number: p.unitNumber ?? null,
  month: p.month,
  amount: p.amount,
  payment_date: p.paymentDate ?? null,
  payment_method: p.paymentMethod ?? null,
  receipt_number: p.receiptNumber ?? null,
  notes: p.notes ?? null,
  created_at: p.createdAt || new Date().toISOString(),
});
export const paymentFromRow = (r: Row): Payment => ({
  id: r.id,
  buildingId: r.building_id,
  unitId: r.unit_id ?? '',
  accountId: r.account_id ?? '',
  residentName: r.resident_name ?? '',
  unitNumber: r.unit_number ?? '',
  month: r.month,
  amount: num(r.amount),
  paymentDate: r.payment_date ?? '',
  paymentMethod: r.payment_method,
  receiptNumber: r.receipt_number ?? '',
  notes: opt(r.notes),
  createdAt: r.created_at ? String(r.created_at) : '',
});

// ---- expenses ----
export const expenseToRow = (e: Expense): Row => ({
  id: e.id,
  building_id: e.buildingId,
  description: e.description,
  amount: e.amount,
  date: e.date ?? null,
  category: e.category ?? null,
  receipt_number: e.receiptNumber ?? null,
  notes: e.notes ?? null,
  created_at: e.createdAt || new Date().toISOString(),
});
export const expenseFromRow = (r: Row): Expense => ({
  id: r.id,
  buildingId: r.building_id,
  description: r.description,
  amount: num(r.amount),
  date: r.date ?? '',
  category: r.category,
  receiptNumber: opt(r.receipt_number),
  notes: opt(r.notes),
  createdAt: r.created_at ? String(r.created_at) : '',
});

// ---- audit logs ----
export const auditToRow = (l: AuditLog): Row => ({
  id: l.id,
  building_id: l.buildingId ?? null,
  type: l.type,
  user_name: l.user,
  date: l.date,
  time: l.time,
  description: l.description,
  amount: l.amount ?? null,
});
export const auditFromRow = (r: Row): AuditLog => ({
  id: r.id,
  buildingId: opt(r.building_id),
  type: r.type,
  user: r.user_name ?? '',
  date: r.date ?? '',
  time: r.time ?? '',
  description: r.description ?? '',
  amount: r.amount === null || r.amount === undefined ? undefined : num(r.amount),
});
