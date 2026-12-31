import { Account, Payment, Expense, BuildingFinancialSummary, AccountBalanceSummary, MonthlyStatementRow } from '../types';

/**
 * Calculates financial totals for a given building
 */
export function calculateBuildingFinancials(
  accounts: Account[],
  payments: Payment[],
  expenses: Expense[],
  totalUnitsCount: number
): BuildingFinancialSummary {
  const accountSummaries = accounts.map(account => calculateAccountBalance(account, payments));

  const totalRequired = accountSummaries.reduce((sum, item) => sum + item.totalRequired, 0);
  const totalPaid = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalOutstanding = Math.max(0, totalRequired - totalPaid);
  const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const netCash = totalPaid - totalExpenses;
  const overdueAccountsCount = accountSummaries.filter(item => item.outstanding > 0).length;

  return {
    totalRequired,
    totalPaid,
    totalOutstanding,
    totalExpenses,
    netCash,
    totalUnits: totalUnitsCount,
    totalAccounts: accounts.length,
    overdueAccountsCount,
  };
}

/**
 * Calculates balance for a single account
 */
export function calculateAccountBalance(account: Account, payments: Payment[]): AccountBalanceSummary {
  const accountPayments = payments.filter(p => p.accountId === account.id);
  const totalPaid = accountPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  // Compute number of active billing months up to current month (e.g. 2026-03)
  const currentYear = 2026;
  const currentMonth = 3; // March 2026

  let joinedYear = currentYear;
  let joinedMonth = 1;

  if (account.joinedDate) {
    const parts = account.joinedDate.split('-');
    if (parts.length >= 2) {
      joinedYear = parseInt(parts[0], 10) || currentYear;
      joinedMonth = parseInt(parts[1], 10) || 1;
    }
  }

  const monthsElapsed = Math.max(1, (currentYear - joinedYear) * 12 + (currentMonth - joinedMonth) + 1);
  const totalRequired = monthsElapsed * (Number(account.monthlySubscription) || 0);
  const outstanding = Math.max(0, totalRequired - totalPaid);

  // Find last payment date
  const sortedPayments = [...accountPayments].sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());
  const lastPaymentDate = sortedPayments[0]?.paymentDate;

  return {
    accountId: account.id,
    name: account.name,
    unitNumber: account.unitNumber,
    floor: account.floor,
    type: account.type,
    monthlySubscription: account.monthlySubscription,
    totalRequired,
    totalPaid,
    outstanding,
    status: outstanding === 0 ? 'مسدد' : 'متأخر',
    lastPaymentDate,
  };
}

/**
 * Generates monthly statements for a specific account for a given year
 */
export function generateAccountMonthlyStatements(
  account: Account,
  payments: Payment[],
  year: number = 2026
): MonthlyStatementRow[] {
  const months = [
    { num: '01', name: 'يناير' },
    { num: '02', name: 'فبراير' },
    { num: '03', name: 'مارس' },
    { num: '04', name: 'أبريل' },
    { num: '05', name: 'مايو' },
    { num: '06', name: 'يونيو' },
    { num: '07', name: 'يوليو' },
    { num: '08', name: 'أغسطس' },
    { num: '09', name: 'سبتمبر' },
    { num: '10', name: 'أكتوبر' },
    { num: '11', name: 'نوفمبر' },
    { num: '12', name: 'ديسمبر' },
  ];

  const currentYear = 2026;
  const currentMonth = 3;

  return months.map(m => {
    const monthKey = `${year}-${m.num}`;
    const isFuture = year > currentYear || (year === currentYear && parseInt(m.num, 10) > currentMonth);
    const required = isFuture ? 0 : Number(account.monthlySubscription) || 0;

    // Filter payments made for this month
    const monthPayments = payments.filter(
      p => p.accountId === account.id && (p.month === monthKey || p.paymentDate.startsWith(monthKey))
    );
    const paid = monthPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const outstanding = Math.max(0, required - paid);

    let status: 'مسدد' | 'متأخر' | 'غير مكتمل' = 'مسدد';
    if (required > 0) {
      if (paid >= required) {
        status = 'مسدد';
      } else if (paid > 0) {
        status = 'غير مكتمل';
      } else {
        status = 'متأخر';
      }
    }

    return {
      month: `${m.name} ${year}`,
      required,
      paid,
      outstanding,
      status,
    };
  });
}

/**
 * Formats a currency amount nicely in Arabic
 */
export function formatCurrency(amount: number, currency: string = '₪'): string {
  const formattedNumber = new Intl.NumberFormat('ar-EG', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amount || 0);

  return `${formattedNumber} ${currency}`;
}

/**
 * Generates an official receipt code
 */
export function generateReceiptNumber(sequence: number): string {
  const year = new Date().getFullYear();
  const padded = String(sequence).padStart(4, '0');
  return `REC-${year}-${padded}`;
}

/**
 * Converts a numerical amount into words in Arabic (Tafqeet)
 */
export function numberToArabicWords(amount: number, currencyName: string = 'شيكل'): string {
  const ones = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
  const tens = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hundreds = ['', 'مائة', 'مئتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

  const num = Math.floor(amount);
  if (num === 0) return `صفر ${currencyName}`;
  if (num === 100) return `مائة ${currencyName} فقط لا غير`;

  const h = Math.floor(num / 100) % 10;
  const t = Math.floor((num % 100) / 10);
  const o = num % 10;

  const parts: string[] = [];
  if (h > 0) parts.push(hundreds[h]);
  if (o > 0 && t === 1) {
    if (o === 1) parts.push('أحد عشر');
    else if (o === 2) parts.push('اثنا عشر');
    else parts.push(`${ones[o]} عشر`);
  } else {
    if (o > 0) parts.push(ones[o]);
    if (t > 0) parts.push(tens[t]);
  }

  return `فقط ${parts.join(' و ')} ${currencyName} لا غير`;
}
