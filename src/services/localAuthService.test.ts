import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticateLocalAdmin,
  authenticateLocalMember,
  createLocalMemberPassword,
  DEMO_ADMIN_USERNAME,
  DEMO_DEFAULT_PASS,
  registerLocalAdmin,
} from './localAuthService';
import { Account } from '../types';

// Minimal in-memory localStorage mock for Node test runner
const memory = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
    removeItem: (k: string) => memory.delete(k),
    clear: () => memory.clear(),
  },
  configurable: true,
});

const sampleAccounts: Account[] = [
  {
    id: 'acc-apt4',
    buildingId: 'b-nour',
    unitId: 'u-nour-4',
    unitNumber: 'شقة 4',
    floor: 2,
    name: 'خالد عبد الرحمن',
    type: 'resident',
    username: 'apt4',
    phone: '0599666777',
    monthlySubscription: 150,
    joinedDate: '2026-01-01',
  },
  {
    id: 'acc-shop1',
    buildingId: 'b-nour',
    unitId: 'u-nour-s1',
    unitNumber: 'محل 1',
    floor: 0,
    name: 'صيدلية النور',
    type: 'shop',
    username: 'shop1',
    phone: '0599111222',
    monthlySubscription: 200,
    joinedDate: '2026-01-01',
  },
];

test('default demo admin authenticates with demo credentials and rejects wrong password', async () => {
  const ok = await authenticateLocalAdmin(DEMO_ADMIN_USERNAME, DEMO_DEFAULT_PASS);
  assert.equal(ok.ok, true);

  const bad = await authenticateLocalAdmin(DEMO_ADMIN_USERNAME, 'wrongpass');
  assert.equal(bad.ok, false);
});

test('registerLocalAdmin validates inputs, prevents duplicates, and allows login', async () => {
  memory.clear();

  const invalid = await registerLocalAdmin({
    name: 'أ',
    username: 'x',
    email: 'bad',
    password: '123',
  });
  assert.equal(invalid.ok, false);

  const created = await registerLocalAdmin({
    name: 'كريم النجار',
    username: 'karim',
    email: 'karim@example.com',
    password: 'Password123',
  });
  assert.equal(created.ok, true);

  const dup = await registerLocalAdmin({
    name: 'كريم مكرر',
    username: 'karim',
    email: 'other@example.com',
    password: 'Password123',
  });
  assert.equal(dup.ok, false);

  const loginByEmail = await authenticateLocalAdmin('karim@example.com', 'Password123');
  assert.equal(loginByEmail.ok, true);

  const loginBad = await authenticateLocalAdmin('karim', 'wrong');
  assert.equal(loginBad.ok, false);
});

test('authenticateLocalMember enforces role match and supports generated passwords', async () => {
  memory.clear();

  const demoOk = await authenticateLocalMember('resident', 'apt4', DEMO_DEFAULT_PASS, sampleAccounts);
  assert.equal(demoOk.ok, true);

  const wrongRole = await authenticateLocalMember('shop', 'apt4', DEMO_DEFAULT_PASS, sampleAccounts);
  assert.equal(wrongRole.ok, false);

  const creds = await createLocalMemberPassword('acc-shop1', 'shop1');
  const oldDemoRejected = await authenticateLocalMember('shop', 'shop1', DEMO_DEFAULT_PASS, sampleAccounts);
  assert.equal(oldDemoRejected.ok, false);

  const customOk = await authenticateLocalMember('shop', 'shop1', creds.password, sampleAccounts);
  assert.equal(customOk.ok, true);
});
