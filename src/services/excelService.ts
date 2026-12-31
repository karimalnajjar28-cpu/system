import * as XLSX from 'xlsx';
import { ExcelImportSummary, ParsedImportRow, Account, Payment, Expense, Unit } from '../types';
import { generateReceiptNumber } from './financialService';

/**
 * Normalizes header keys to lowercase trimmed strings without special symbols
 */
function cleanKey(key: string): string {
  if (!key) return '';
  return String(key).trim().toLowerCase().replace(/[\s_\-#]+/g, '');
}

/**
 * Header dictionary mappings
 */
const ACCOUNT_KEYS = {
  name: ['الاسم', 'اسم', 'الساكن', 'المستأجر', 'المالك', 'name', 'resident', 'residentname', 'owner'],
  username: ['اسمالمستخدم', 'المستخدم', 'username', 'user'],
  password: ['كلمةالمرور', 'المرور', 'password', 'pass'],
  floor: ['الطابق', 'طابق', 'الدور', 'floor', 'level'],
  unit: ['الوحدة', 'وحدة', 'الشقة', 'المحل', 'رقمشقة', 'رقموحدة', 'unit', 'unitnumber', 'apartment'],
  subscription: ['الاشتراكالشهري', 'الاشتراك', 'المبلغالشهري', 'القيمةالشهرية', 'subscription', 'monthlysubscription', 'monthlyfee'],
  phone: ['الهاتف', 'الجوال', 'رقمالهاتف', 'الموبايل', 'phone', 'mobile'],
};

const PAYMENT_KEYS = {
  resident: ['اسمالساكن', 'الساكن', 'المستفيد', 'الاسم', 'resident', 'residentname', 'name', 'payer'],
  username: ['اسمالمستخدم', 'المستخدم', 'username'],
  unit: ['الوحدة', 'رقمشقة', 'الشقة', 'unit', 'unitnumber'],
  month: ['الشهر', 'شهر', 'الفترة', 'عنشهر', 'month', 'period'],
  amount: ['المبلغ', 'الدفعة', 'القيمة', 'amount', 'paid', 'paidamount'],
  date: ['التاريخ', 'تاريخالدفع', 'تاريخ', 'date', 'paymentdate'],
  method: ['طريقةالدفع', 'وسيلةالدفع', 'النوع', 'method', 'paymentmethod'],
};

const EXPENSE_KEYS = {
  description: ['الوصف', 'اسمالمصروف', 'البيان', 'المصروف', 'description', 'expense', 'title', 'item'],
  amount: ['المبلغ', 'القيمة', 'التكلفة', 'amount', 'cost'],
  date: ['التاريخ', 'تاريخالمصروف', 'date'],
  category: ['التصنيف', 'النوع', 'الفئة', 'category', 'type'],
  notes: ['الملاحظة', 'ملاحظات', 'ملاحظة', 'note', 'notes'],
};

function matchKey(cleaned: string, dictionary: string[]): boolean {
  return dictionary.some(d => cleanKey(d) === cleaned || cleaned.includes(cleanKey(d)));
}

/**
 * Determines row type (account, payment, expense) based on keys present
 */
function detectRowType(row: Record<string, any>): 'account' | 'payment' | 'expense' | 'unknown' {
  const keys = Object.keys(row).map(cleanKey);

  // Check expense indicators
  const hasDesc = keys.some(k => matchKey(k, EXPENSE_KEYS.description));
  const hasExpenseAmt = keys.some(k => matchKey(k, EXPENSE_KEYS.amount));
  if (hasDesc && hasExpenseAmt && !keys.some(k => matchKey(k, ACCOUNT_KEYS.unit))) {
    return 'expense';
  }

  // Check payment indicators
  const hasPaymentMonth = keys.some(k => matchKey(k, PAYMENT_KEYS.month));
  const hasPaymentAmt = keys.some(k => matchKey(k, PAYMENT_KEYS.amount));
  if (hasPaymentMonth && hasPaymentAmt) {
    return 'payment';
  }

  // Check account indicators
  const hasUnit = keys.some(k => matchKey(k, ACCOUNT_KEYS.unit));
  const hasName = keys.some(k => matchKey(k, ACCOUNT_KEYS.name));
  const hasSub = keys.some(k => matchKey(k, ACCOUNT_KEYS.subscription));
  if (hasUnit && (hasName || hasSub)) {
    return 'account';
  }

  return 'unknown';
}

function extractValue(row: Record<string, any>, dict: string[]): any {
  for (const [key, val] of Object.entries(row)) {
    const ck = cleanKey(key);
    if (dict.some(d => cleanKey(d) === ck)) {
      return val;
    }
  }
  // Try partial match
  for (const [key, val] of Object.entries(row)) {
    const ck = cleanKey(key);
    if (dict.some(d => ck.includes(cleanKey(d)) || cleanKey(d).includes(ck))) {
      return val;
    }
  }
  return undefined;
}

/**
 * Parses any uploaded Excel (.xlsx, .xls) or CSV file from browser File
 */
export async function parseExcelFile(
  file: File,
  existingAccounts: Account[],
  existingPayments: Payment[],
  existingExpenses: Expense[]
): Promise<ExcelImportSummary> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

  const summary: ExcelImportSummary = {
    fileName: file.name,
    sheetsCount: workbook.SheetNames.length,
    sheetNames: workbook.SheetNames,
    totalRows: 0,
    detectedAccounts: 0,
    detectedPayments: 0,
    detectedExpenses: 0,
    validRowsCount: 0,
    invalidRowsCount: 0,
    duplicateRowsCount: 0,
    unknownRowsCount: 0,
    items: [],
  };

  let rowCounter = 0;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, {
      defval: '',
      raw: false,
    });

    rawRows.forEach((row, index) => {
      rowCounter++;
      // Skip completely empty rows
      const hasAnyValue = Object.values(row).some(v => v !== null && v !== undefined && String(v).trim() !== '');
      if (!hasAnyValue) return;

      const detectedType = detectRowType(row);
      const errors: string[] = [];
      let isDuplicate = false;
      const parsedData: Record<string, any> = {};

      if (detectedType === 'account') {
        summary.detectedAccounts++;
        const name = String(extractValue(row, ACCOUNT_KEYS.name) || '').trim();
        const unit = String(extractValue(row, ACCOUNT_KEYS.unit) || '').trim();
        const floor = parseInt(String(extractValue(row, ACCOUNT_KEYS.floor) || '1'), 10);
        const sub = parseFloat(String(extractValue(row, ACCOUNT_KEYS.subscription) || '0'));
        const username = String(extractValue(row, ACCOUNT_KEYS.username) || unit.toLowerCase().replace(/[^a-z0-9]/g, '') || `user${rowCounter}`).trim();
        const phone = String(extractValue(row, ACCOUNT_KEYS.phone) || '').trim();

        if (!name) errors.push('اسم الساكن مفقود');
        if (!unit) errors.push('رقم الوحدة/الشقة مفقود');
        if (isNaN(sub) || sub < 0) errors.push('قيمة الاشتراك غير صحيحة');

        // Check if account already exists
        const exists = existingAccounts.some(
          a => a.unitNumber.toLowerCase() === unit.toLowerCase() || (username && a.username.toLowerCase() === username.toLowerCase())
        );
        if (exists) {
          isDuplicate = true; // Will trigger UPDATE instead of duplicate error
        }

        parsedData.name = name;
        parsedData.unitNumber = unit;
        parsedData.floor = isNaN(floor) ? 1 : floor;
        parsedData.monthlySubscription = isNaN(sub) ? 0 : sub;
        parsedData.username = username;
        parsedData.phone = phone;
        parsedData.type = unit.includes('محل') || unit.toLowerCase().includes('shop') ? 'shop' : 'apartment';

      } else if (detectedType === 'payment') {
        summary.detectedPayments++;
        const resident = String(extractValue(row, PAYMENT_KEYS.resident) || '').trim();
        const unit = String(extractValue(row, PAYMENT_KEYS.unit) || '').trim();
        const month = String(extractValue(row, PAYMENT_KEYS.month) || '').trim();
        const amount = parseFloat(String(extractValue(row, PAYMENT_KEYS.amount) || '0'));
        const date = String(extractValue(row, PAYMENT_KEYS.date) || '').trim();
        const method = String(extractValue(row, PAYMENT_KEYS.method) || 'cash').trim();

        if (!resident && !unit) errors.push('بيانات الوحدة أو الساكن مفقودة');
        if (!month) errors.push('الشهر مفقود');
        if (isNaN(amount) || amount <= 0) errors.push('المبلغ غير صحيح أو يساوي صفر');
        if (!date) errors.push('تاريخ الدفع غير محدد');

        // Check duplicate payment
        const exists = existingPayments.some(
          p => (p.residentName.includes(resident) || p.unitNumber === unit) &&
               p.month === month &&
               Math.abs(p.amount - amount) < 0.1
        );
        if (exists) {
          isDuplicate = true;
          errors.push('دفعة متطابقة مسجلة مسبقاً لنفس الحساب والشهر');
        }

        parsedData.residentName = resident;
        parsedData.unitNumber = unit;
        parsedData.month = month;
        parsedData.amount = amount;
        parsedData.paymentDate = date || new Date().toISOString().split('T')[0];
        parsedData.paymentMethod = method;

      } else if (detectedType === 'expense') {
        summary.detectedExpenses++;
        const description = String(extractValue(row, EXPENSE_KEYS.description) || '').trim();
        const amount = parseFloat(String(extractValue(row, EXPENSE_KEYS.amount) || '0'));
        const date = String(extractValue(row, EXPENSE_KEYS.date) || '').trim();
        const category = String(extractValue(row, EXPENSE_KEYS.category) || 'other').trim();

        if (!description) errors.push('وصف المصروف مفقود');
        if (isNaN(amount) || amount <= 0) errors.push('قيمة المصروف غير صحيحة');
        if (!date) errors.push('تاريخ المصروف مفقود');

        // Duplicate expense check
        const exists = existingExpenses.some(
          e => e.description.toLowerCase() === description.toLowerCase() &&
               Math.abs(e.amount - amount) < 0.1 &&
               e.date === date
        );
        if (exists) {
          isDuplicate = true;
          errors.push('مصروف متطابق مسجل مسبقاً بنفس الوصف والتاريخ والمبلغ');
        }

        parsedData.description = description;
        parsedData.amount = amount;
        parsedData.date = date || new Date().toISOString().split('T')[0];
        parsedData.category = category;

      } else {
        summary.unknownRowsCount++;
        errors.push('تعذر التعرف التلقائي على نوع الصف (يرجى التأكد من أسماء الأعمدة)');
      }

      const isValid = errors.length === 0;

      if (isValid) {
        summary.validRowsCount++;
      } else {
        summary.invalidRowsCount++;
      }

      if (isDuplicate) {
        summary.duplicateRowsCount++;
      }

      summary.items.push({
        id: `import-row-${sheetName}-${index + 1}`,
        sheetName,
        rowNumber: index + 2, // header is row 1
        type: detectedType,
        data: { ...row, ...parsedData },
        isValid,
        isDuplicate,
        errorMessages: errors,
      });
    });
  }

  summary.totalRows = summary.items.length;
  return summary;
}
