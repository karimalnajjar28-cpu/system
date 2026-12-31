import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAccountBalance,
  calculateBuildingFinancials,
  generateAccountMonthlyStatements,
  numberToArabicWords,
} from './financialService';
import { Account, Expense, Payment } from '../types';

const sampleAccount: Account = {
  id: 'acc-1',
  buildingId: 'b-1',
  unitId: 'u-1',
  unitNumber: 'شقة 1',
  floor: 1,
  name: 'أحمد المصري',
  type: 'resident',
  username: 'apt1',
  phone: '0599000000',
  monthlySubscription: 150,
  joinedDate: '2026-01-01',
};

const samplePayments: Payment[] = [
  {
    id: 'p-1',
    buildingId: 'b-1',
    unitId: 'u-1',
    accountId: 'acc-1',
    residentName: 'أحمد المصري',
    unitNumber: 'شقة 1',
    month: '2026-01',
    amount: 150,
    paymentDate: '2026-01-05',
    paymentMethod: 'cash',
    receiptNumber: 'REC-2026-0001',
    createdAt: '2026-01-05T10:00:00Z',
  },
  {
    id: 'p-2',
    buildingId: 'b-1',
    unitId: 'u-1',
    accountId: 'acc-1',
    residentName: 'أحمد المصري',
    unitNumber: 'شقة 1',
    month: '2026-02',
    amount: 100,
    paymentDate: '2026-02-05',
    paymentMethod: 'bank_transfer',
    receiptNumber: 'REC-2026-0002',
    createdAt: '2026-02-05T10:00:00Z',
  },
];

const sampleExpenses: Expense[] = [
  {
    id: 'e-1',
    buildingId: 'b-1',
    description: 'كهرباء المصعد',
    amount: 80,
    date: '2026-01-20',
    category: 'electricity',
    createdAt: '2026-01-20T10:00:00Z',
  },
];

test('calculateAccountBalance computes required, paid, and outstanding accurately', () => {
  const result = calculateAccountBalance(sampleAccount, samplePayments);
  assert.equal(result.totalRequired, 450); // Jan, Feb, Mar 2026
  assert.equal(result.totalPaid, 250);
  assert.equal(result.outstanding, 200);
  assert.equal(result.status, 'متأخر');
  assert.equal(result.lastPaymentDate, '2026-02-05');
});

test('calculateBuildingFinancials computes netCash and overdue accounts', () => {
  const summary = calculateBuildingFinancials([sampleAccount], samplePayments, sampleExpenses, 4);
  assert.equal(summary.totalRequired, 450);
  assert.equal(summary.totalPaid, 250);
  assert.equal(summary.totalOutstanding, 200);
  assert.equal(summary.totalExpenses, 80);
  assert.equal(summary.netCash, 170);
  assert.equal(summary.overdueAccountsCount, 1);
  assert.equal(summary.totalUnits, 4);
});

test('generateAccountMonthlyStatements marks paid, partial, and overdue months', () => {
  const rows = generateAccountMonthlyStatements(sampleAccount, samplePayments, 2026);
  assert.equal(rows.length, 12);
  assert.equal(rows[0].status, 'مسدد');
  assert.equal(rows[1].status, 'غير مكتمل');
  assert.equal(rows[2].status, 'متأخر');
  assert.equal(rows[3].required, 0);
});

test('numberToArabicWords handles zero and hundreds', () => {
  assert.equal(numberToArabicWords(0, 'شيكل'), 'صفر شيكل');
  assert.equal(numberToArabicWords(100, 'شيكل'), 'مائة شيكل فقط لا غير');
});
