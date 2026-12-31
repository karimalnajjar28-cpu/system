export type UnitType = 'apartment' | 'shop';
export type AccountType = 'resident' | 'shop';
export type UnitStatus = 'occupied' | 'vacant' | 'maintenance';
export type PaymentStatus = 'paid' | 'overdue' | 'partial';
export type PaymentMethod = 'cash' | 'bank_transfer' | 'electronic' | 'other';
export type ExpenseCategory = 
  | 'electricity' 
  | 'water' 
  | 'cleaning' 
  | 'maintenance' 
  | 'elevator' 
  | 'security' 
  | 'repairs' 
  | 'other';

export interface Building {
  id: string;
  name: string;
  address: string;
  floors: number;
  apartmentCount: number;
  shopCount: number;
  defaultSubscription: number;
  currency: string;
  contactPhone: string;
  whatsappNumber: string;
  logo?: string;
  notes?: string;
  createdAt: string;
}

export interface Unit {
  id: string;
  buildingId: string;
  unitNumber: string;
  floor: number;
  type: UnitType;
  status: UnitStatus;
  monthlySubscription: number;
  accountId?: string;
  residentName?: string;
}

export interface Account {
  id: string;
  buildingId: string;
  unitId: string;
  unitNumber: string;
  floor: number;
  name: string;
  type: AccountType;
  username: string;
  phone: string;
  email?: string;
  monthlySubscription: number;
  joinedDate: string;
  notes?: string;
}

export interface Payment {
  id: string;
  buildingId: string;
  unitId: string;
  accountId: string;
  residentName: string;
  unitNumber: string;
  month: string; // e.g. "2026-03"
  amount: number;
  paymentDate: string; // ISO date or "YYYY-MM-DD"
  paymentMethod: PaymentMethod;
  receiptNumber: string;
  notes?: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  buildingId: string;
  description: string;
  amount: number;
  date: string;
  category: ExpenseCategory;
  receiptNumber?: string;
  notes?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  buildingId?: string;
  type: 'payment' | 'expense' | 'account_create' | 'account_update' | 'import' | 'settings' | 'building_create';
  user: string;
  date: string;
  time: string;
  description: string;
  amount?: number;
}

export interface MonthlyStatementRow {
  month: string;
  required: number;
  paid: number;
  outstanding: number;
  status: 'مسدد' | 'متأخر' | 'غير مكتمل';
}

export interface AccountBalanceSummary {
  accountId: string;
  name: string;
  unitNumber: string;
  floor: number;
  type: AccountType;
  monthlySubscription: number;
  totalRequired: number;
  totalPaid: number;
  outstanding: number;
  status: 'مسدد' | 'متأخر';
  lastPaymentDate?: string;
}

export interface BuildingFinancialSummary {
  totalRequired: number;
  totalPaid: number;
  totalOutstanding: number;
  totalExpenses: number;
  netCash: number;
  totalUnits: number;
  totalAccounts: number;
  overdueAccountsCount: number;
}

export interface ParsedImportRow {
  id: string;
  sheetName: string;
  rowNumber: number;
  type: 'account' | 'payment' | 'expense' | 'unknown';
  data: Record<string, any>;
  isValid: boolean;
  isDuplicate: boolean;
  errorMessages: string[];
}

export interface ExcelImportSummary {
  fileName: string;
  sheetsCount: number;
  sheetNames: string[];
  totalRows: number;
  detectedAccounts: number;
  detectedPayments: number;
  detectedExpenses: number;
  validRowsCount: number;
  invalidRowsCount: number;
  duplicateRowsCount: number;
  unknownRowsCount: number;
  items: ParsedImportRow[];
}

export interface UserSession {
  role: 'admin' | 'resident' | 'shop';
  username: string;
  name: string;
  buildingId?: string;
  accountId?: string;
  unitNumber?: string;
  issuedAt?: number;
}
