import { Account } from '../types';

export interface LocalAdminAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface LocalMemberCredential {
  accountId: string;
  username: string;
  salt: string;
  passwordHash: string;
}

interface LocalAuthStore {
  admins: LocalAdminAccount[];
  members: LocalMemberCredential[];
}

const LOCAL_AUTH_KEY = 'sandoqi_local_auth_v1';
export const DEMO_ADMIN_USERNAME = 'admin';
export const DEMO_DEFAULT_PASS = '123456';

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function generateSalt(): string {
  if (globalThis.crypto?.getRandomValues) {
    const arr = new Uint8Array(12);
    globalThis.crypto.getRandomValues(arr);
    return toHex(arr.buffer);
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (globalThis.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return toHex(digest);
  }
  // Minimal deterministic fallback if SubtleCrypto is unavailable
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
}

export function generateTempPassword(length: number = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let result = '';
  if (globalThis.crypto?.getRandomValues) {
    const arr = new Uint8Array(length);
    globalThis.crypto.getRandomValues(arr);
    for (let i = 0; i < length; i++) {
      result += chars[arr[i] % chars.length];
    }
    return result;
  }
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function getStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function readStore(): LocalAuthStore {
  const ls = getStorage();
  if (!ls) return { admins: [], members: [] };
  try {
    const raw = ls.getItem(LOCAL_AUTH_KEY);
    if (!raw) return { admins: [], members: [] };
    const parsed = JSON.parse(raw) as Partial<LocalAuthStore>;
    return {
      admins: Array.isArray(parsed.admins) ? parsed.admins : [],
      members: Array.isArray(parsed.members) ? parsed.members : [],
    };
  } catch {
    return { admins: [], members: [] };
  }
}

function writeStore(store: LocalAuthStore): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(LOCAL_AUTH_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('Failed to persist local auth store', err);
  }
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_.-]{3,30}$/.test(username.trim().toLowerCase());
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim().toLowerCase());
}

export async function registerLocalAdmin(input: {
  name: string;
  username: string;
  email: string;
  password: string;
}): Promise<{ ok: true; admin: { username: string; name: string; email: string } } | { ok: false; error: string }> {
  const name = input.name.trim();
  const username = input.username.trim().toLowerCase();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (name.length < 2) {
    return { ok: false, error: 'يرجى إدخال الاسم الكامل (حرفان على الأقل).' };
  }
  if (!isValidUsername(username)) {
    return { ok: false, error: 'اسم المستخدم يجب أن يكون بحروف إنجليزية وأرقام فقط (3 إلى 30 حرفاً).' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'يرجى إدخال بريد إلكتروني صحيح.' };
  }
  if (!password || password.length < 6) {
    return { ok: false, error: 'كلمة المرور يجب أن تكون 6 أحرف أو أكثر.' };
  }

  const store = readStore();
  if (username === DEMO_ADMIN_USERNAME || store.admins.some(a => a.username === username)) {
    return { ok: false, error: 'اسم المستخدم مستخدم من قبل. اختر اسماً آخر.' };
  }
  if (store.admins.some(a => a.email === email)) {
    return { ok: false, error: 'هذا البريد الإلكتروني مسجل مسبقاً.' };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const newAdmin: LocalAdminAccount = {
    id: 'adm-' + Date.now().toString(36),
    name,
    username,
    email,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  store.admins.push(newAdmin);
  writeStore(store);

  return { ok: true, admin: { username: newAdmin.username, name: newAdmin.name, email: newAdmin.email } };
}

export async function authenticateLocalAdmin(
  identifier: string,
  password: string
): Promise<{ ok: true; admin: { username: string; name: string } } | { ok: false; error: string }> {
  const clean = identifier.trim().toLowerCase();
  if (!clean) {
    return { ok: false, error: 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني.' };
  }
  if (!password) {
    return { ok: false, error: 'يرجى إدخال كلمة المرور.' };
  }

  // Default seeded demo admin
  if ((clean === DEMO_ADMIN_USERNAME || clean === 'admin@sandoqi.app') && password === DEMO_DEFAULT_PASS) {
    return { ok: true, admin: { username: DEMO_ADMIN_USERNAME, name: 'مدير الصندوق والنظام' } };
  }

  const store = readStore();
  const matched = store.admins.find(a => a.username === clean || a.email === clean);
  if (!matched) {
    return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
  }
  const computed = await hashPassword(password, matched.salt);
  if (computed !== matched.passwordHash) {
    return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
  }
  return { ok: true, admin: { username: matched.username, name: matched.name } };
}

export async function createLocalMemberPassword(
  accountId: string,
  username: string
): Promise<{ username: string; password: string }> {
  const cleanUser = username.trim().toLowerCase();
  const password = generateTempPassword(8);
  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);

  const store = readStore();
  const idx = store.members.findIndex(m => m.accountId === accountId || m.username === cleanUser);
  const cred: LocalMemberCredential = { accountId, username: cleanUser, salt, passwordHash };
  if (idx >= 0) {
    store.members[idx] = cred;
  } else {
    store.members.push(cred);
  }
  writeStore(store);

  return { username: cleanUser, password };
}

export async function authenticateLocalMember(
  role: 'resident' | 'shop',
  username: string,
  password: string,
  accounts: Account[]
): Promise<{ ok: true; account: Account } | { ok: false; error: string }> {
  const clean = username.trim().toLowerCase();
  if (!clean) {
    return { ok: false, error: 'يرجى إدخال اسم المستخدم.' };
  }
  if (!password) {
    return { ok: false, error: 'يرجى إدخال كلمة المرور.' };
  }

  const account = accounts.find(a => a.username.toLowerCase() === clean);
  if (!account) {
    return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
  }
  if (account.type !== role) {
    return {
      ok: false,
      error: account.type === 'shop'
        ? 'هذا الحساب مسجل كمحل تجاري. اختر تبويب "محل تجاري".'
        : 'هذا الحساب مسجل كساكن شقة. اختر تبويب "ساكن شقة".',
    };
  }

  const store = readStore();
  const cred = store.members.find(m => m.accountId === account.id || m.username === clean);
  if (cred) {
    const computed = await hashPassword(password, cred.salt);
    if (computed !== cred.passwordHash) {
      return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
    }
    return { ok: true, account };
  }

  // Fallback only for seeded local demo accounts without a custom generated password
  if (password !== DEMO_DEFAULT_PASS) {
    return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
  }
  return { ok: true, account };
}
