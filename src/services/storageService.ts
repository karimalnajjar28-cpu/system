import { Building, Unit, Account, Payment, Expense, AuditLog } from '../types';
import { supabase } from './supabaseClient';
import {
  buildingToRow, buildingFromRow,
  unitToRow, unitFromRow,
  accountToRow, accountFromRow,
  paymentToRow, paymentFromRow,
  expenseToRow, expenseFromRow,
  auditToRow, auditFromRow,
} from './cloudMappers';
import {
  INITIAL_BUILDINGS,
  INITIAL_UNITS_NOUR,
  INITIAL_ACCOUNTS_NOUR,
  INITIAL_PAYMENTS_NOUR,
  INITIAL_EXPENSES_NOUR,
  INITIAL_AUDIT_LOGS,
} from '../data/demoData';

/**
 * طبقة البيانات: مصدر الحقيقة هو Supabase (مع RLS حسب الدور).
 * القراءات تتم من كاش في الذاكرة يُملأ عبر hydrate() بعد تسجيل الدخول،
 * لذلك تبقى الدوال متزامنة كما كانت. الكتابة تُحدّث الكاش فوراً ثم تُرسل للسيرفر.
 * لا تُخزن أي بيانات حساسة في localStorage، فقط مفتاح المبنى النشط (تفضيل واجهة).
 */

const ACTIVE_BUILDING_KEY = 'sandoqi_active_building_id_v1';
const DEMO_DATA_KEY = 'sandoqi_demo_data_v1';
const AUDIT_CACHE_LIMIT = 200;

interface Snapshot {
  buildings: Building[];
  units: Unit[];
  accounts: Account[];
  payments: Payment[];
  expenses: Expense[];
  auditLogs: AuditLog[];
}

const emptySnapshot = (): Snapshot => ({
  buildings: [],
  units: [],
  accounts: [],
  payments: [],
  expenses: [],
  auditLogs: [],
});

class StorageService {
  private data: Snapshot = emptySnapshot();
  private demoMode = false;

  /** يُستدعى عند بدء التطبيق. الحمل الفعلي يتم في hydrate(). */
  public init() {}

  public isDemoMode(): boolean {
    return this.demoMode;
  }

  /** يحمّل البيانات التجريبية محلياً عند عدم إعداد Supabase. */
  public hydrateDemo(): boolean {
    this.demoMode = true;
    try {
      const saved = localStorage.getItem(DEMO_DATA_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Snapshot>;
        if (Array.isArray(parsed.buildings) && parsed.buildings.length > 0) {
          this.data = {
            buildings: parsed.buildings,
            units: parsed.units ?? [],
            accounts: parsed.accounts ?? [],
            payments: parsed.payments ?? [],
            expenses: parsed.expenses ?? [],
            auditLogs: parsed.auditLogs ?? [],
          };
          return true;
        }
      }
    } catch (err) {
      console.error('Failed to read local demo data', err);
    }
    this.data = {
      buildings: INITIAL_BUILDINGS.map(b => ({ ...b })),
      units: INITIAL_UNITS_NOUR.map(u => ({ ...u })),
      accounts: INITIAL_ACCOUNTS_NOUR.map(a => ({ ...a })),
      payments: INITIAL_PAYMENTS_NOUR.map(p => ({ ...p })),
      expenses: INITIAL_EXPENSES_NOUR.map(e => ({ ...e })),
      auditLogs: INITIAL_AUDIT_LOGS.map(l => ({ ...l })),
    };
    this.saveDemo();
    return true;
  }

  private saveDemo(): void {
    if (!this.demoMode) return;
    try {
      localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(this.data));
    } catch (err) {
      console.error('Failed to save local demo data', err);
    }
  }

  /** يحمّل كل البيانات التي يسمح بها RLS للمستخدم الحالي. يرجع false عند الفشل. */
  public async hydrate(): Promise<boolean> {
    if (!supabase) return false;
    const [b, u, a, p, e, l] = await Promise.all([
      supabase.from('buildings').select('*'),
      supabase.from('units').select('*'),
      supabase.from('accounts').select('*'),
      supabase.from('payments').select('*').order('payment_date', { ascending: true }),
      supabase.from('expenses').select('*').order('date', { ascending: true }),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(AUDIT_CACHE_LIMIT),
    ]);
    const failed = [b, u, a, p, e, l].find(r => r.error);
    if (failed) {
      console.error('Failed to load data from server', failed.error);
      return false;
    }
    this.data = {
      buildings: (b.data ?? []).map(buildingFromRow),
      units: (u.data ?? []).map(unitFromRow),
      accounts: (a.data ?? []).map(accountFromRow),
      payments: (p.data ?? []).map(paymentFromRow),
      expenses: (e.data ?? []).map(expenseFromRow),
      auditLogs: (l.data ?? []).map(auditFromRow),
    };
    return true;
  }

  /** يمسح الكاش عند الخروج. */
  public clearCache(): void {
    this.data = emptySnapshot();
    this.demoMode = false;
  }

  // ---- sync helpers ----
  private write(table: string, row: Record<string, unknown>): void {
    if (this.demoMode) {
      this.saveDemo();
      return;
    }
    if (!supabase) return;
    supabase
      .from(table)
      .upsert(row)
      .then(({ error }) => {
        if (error) console.error(`Failed to save to ${table}`, error);
      });
  }

  private remove(table: string, id: string): void {
    if (this.demoMode) {
      this.saveDemo();
      return;
    }
    if (!supabase) return;
    supabase
      .from(table)
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error(`Failed to delete from ${table}`, error);
      });
  }

  // --- Active Building (تفضيل واجهة فقط) ---
  public getActiveBuildingId(): string {
    const buildings = this.getBuildings();
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(ACTIVE_BUILDING_KEY);
    } catch {
      stored = null;
    }
    if (stored && buildings.some(b => b.id === stored)) {
      return stored;
    }
    return buildings[0]?.id || '';
  }

  public setActiveBuildingId(id: string): void {
    try {
      localStorage.setItem(ACTIVE_BUILDING_KEY, id);
    } catch (err) {
      console.error('Failed to save active building', err);
    }
  }

  // --- Buildings ---
  public getBuildings(): Building[] {
    return this.data.buildings;
  }

  public getBuildingById(id: string): Building | undefined {
    return this.getBuildings().find(b => b.id === id);
  }

  public saveBuilding(building: Building): void {
    const list = this.data.buildings;
    const index = list.findIndex(b => b.id === building.id);
    if (index >= 0) {
      list[index] = building;
    } else {
      list.push(building);
    }
    this.write('buildings', buildingToRow(building));

    this.logActivity({
      buildingId: building.id,
      type: index >= 0 ? 'account_update' : 'building_create',
      user: 'مدير النظام',
      description: index >= 0 ? `تحديث بيانات المبنى: ${building.name}` : `إنشاء مبنى جديد: ${building.name}`,
    });
  }

  public deleteBuilding(id: string): void {
    this.data.buildings = this.data.buildings.filter(b => b.id !== id);
    this.data.units = this.data.units.filter(u => u.buildingId !== id);
    this.data.accounts = this.data.accounts.filter(a => a.buildingId !== id);
    this.data.payments = this.data.payments.filter(p => p.buildingId !== id);
    this.data.expenses = this.data.expenses.filter(e => e.buildingId !== id);
    this.data.auditLogs = this.data.auditLogs.filter(l => l.buildingId !== id);
    if (this.demoMode) {
      this.saveDemo();
    } else {
      this.remove('buildings', id);
    }
    if (this.getActiveBuildingId() === id && this.data.buildings.length > 0) {
      this.setActiveBuildingId(this.data.buildings[0].id);
    }
  }

  // --- Units ---
  public getUnits(buildingId?: string): Unit[] {
    const units = this.data.units;
    if (buildingId) {
      return units.filter(u => u.buildingId === buildingId);
    }
    return units;
  }

  public saveUnit(unit: Unit): void {
    const list = this.data.units;
    const index = list.findIndex(u => u.id === unit.id);
    if (index >= 0) {
      list[index] = unit;
    } else {
      list.push(unit);
    }
    this.write('units', unitToRow(unit));
  }

  public saveUnits(units: Unit[]): void {
    if (units.length === 0) return;
    for (const unit of units) {
      const index = this.data.units.findIndex(u => u.id === unit.id);
      if (index >= 0) {
        this.data.units[index] = unit;
      } else {
        this.data.units.push(unit);
      }
    }
    if (this.demoMode) {
      this.saveDemo();
      return;
    }
    if (!supabase) return;
    supabase
      .from('units')
      .upsert(units.map(unitToRow))
      .then(({ error }) => {
        if (error) console.error('Failed to batch save units', error);
      });
  }

  public deleteUnit(id: string): void {
    this.data.units = this.data.units.filter(u => u.id !== id);
    this.remove('units', id);
  }

  // --- Accounts / Residents & Shops ---
  public getAccounts(buildingId?: string): Account[] {
    const accounts = this.data.accounts;
    if (buildingId) {
      return accounts.filter(a => a.buildingId === buildingId);
    }
    return accounts;
  }

  public getAccountById(id: string): Account | undefined {
    return this.getAccounts().find(a => a.id === id);
  }

  public saveAccount(account: Account): void {
    const list = this.data.accounts;
    const index = list.findIndex(a => a.id === account.id);
    const isNew = index < 0;

    if (index >= 0) {
      list[index] = account;
    } else {
      list.push(account);
    }
    this.write('accounts', accountToRow(account));

    // Update associated unit status
    if (account.unitId) {
      const unit = this.data.units.find(u => u.id === account.unitId);
      if (unit) {
        unit.status = 'occupied';
        unit.residentName = account.name;
        unit.accountId = account.id;
        this.saveUnit(unit);
      }
    }

    this.logActivity({
      buildingId: account.buildingId,
      type: isNew ? 'account_create' : 'account_update',
      user: 'مدير الصندوق',
      description: isNew ? `إضافة حساب جديد: ${account.name} (${account.unitNumber})` : `تحديث بيانات الحساب: ${account.name}`,
    });
  }

  public deleteAccount(id: string): void {
    const account = this.getAccountById(id);
    this.data.accounts = this.data.accounts.filter(a => a.id !== id);
    this.remove('accounts', id);

    if (account?.unitId) {
      const unit = this.data.units.find(u => u.id === account.unitId);
      if (unit) {
        unit.status = 'vacant';
        unit.residentName = undefined;
        unit.accountId = undefined;
        this.saveUnit(unit);
      }
    }
  }

  // --- Payments ---
  public getPayments(buildingId?: string): Payment[] {
    const payments = this.data.payments;
    if (buildingId) {
      return payments.filter(p => p.buildingId === buildingId);
    }
    return payments;
  }

  public savePayment(payment: Payment): void {
    const list = this.data.payments;
    const index = list.findIndex(p => p.id === payment.id);
    if (index >= 0) {
      list[index] = payment;
    } else {
      list.push(payment);
    }
    this.write('payments', paymentToRow(payment));

    this.logActivity({
      buildingId: payment.buildingId,
      type: 'payment',
      user: 'أمين الصندوق',
      description: `تسجيل دفعة بقيمة ${payment.amount} لـ ${payment.residentName} (${payment.unitNumber})`,
      amount: payment.amount,
    });
  }

  public deletePayment(id: string): void {
    this.data.payments = this.data.payments.filter(p => p.id !== id);
    this.remove('payments', id);
  }

  // --- Expenses ---
  public getExpenses(buildingId?: string): Expense[] {
    const expenses = this.data.expenses;
    if (buildingId) {
      return expenses.filter(e => e.buildingId === buildingId);
    }
    return expenses;
  }

  public saveExpense(expense: Expense): void {
    const list = this.data.expenses;
    const index = list.findIndex(e => e.id === expense.id);
    if (index >= 0) {
      list[index] = expense;
    } else {
      list.push(expense);
    }
    this.write('expenses', expenseToRow(expense));

    this.logActivity({
      buildingId: expense.buildingId,
      type: 'expense',
      user: 'أمين الصندوق',
      description: `تسجيل مصروف: ${expense.description}`,
      amount: expense.amount,
    });
  }

  public deleteExpense(id: string): void {
    this.data.expenses = this.data.expenses.filter(e => e.id !== id);
    this.remove('expenses', id);
  }

  // --- Audit Logs ---
  public getAuditLogs(buildingId?: string): AuditLog[] {
    const logs = this.data.auditLogs;
    if (buildingId) {
      return logs.filter(l => !l.buildingId || l.buildingId === buildingId);
    }
    return logs;
  }

  public logActivity(log: {
    buildingId?: string;
    type: AuditLog['type'];
    user: string;
    description: string;
    amount?: number;
  }): void {
    const now = new Date();
    const newLog: AuditLog = {
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      buildingId: log.buildingId,
      type: log.type,
      user: log.user,
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      description: log.description,
      amount: log.amount,
    };
    this.data.auditLogs.unshift(newLog);
    this.data.auditLogs = this.data.auditLogs.slice(0, AUDIT_CACHE_LIMIT);
    this.write('audit_logs', auditToRow(newLog));
  }
}

export const storage = new StorageService();
