import { Account, Building, Expense, Payment } from '../types';
import {
  calculateAccountBalance,
  calculateBuildingFinancials,
  formatCurrency,
} from './financialService';

export interface ZaiAssistantStatus {
  configured: boolean;
  model: string;
  provider: string;
}

export interface ZaiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export function buildBuildingContextSummary(
  building: Building,
  accounts: Account[],
  payments: Payment[],
  expenses: Expense[],
  totalUnits: number
): string {
  const currency = building.currency || '₪';
  const fin = calculateBuildingFinancials(accounts, payments, expenses, totalUnits);
  const collectionPct =
    fin.totalRequired > 0 ? Math.round((fin.totalPaid / fin.totalRequired) * 100) : 0;

  const balances = accounts
    .map(a => ({ account: a, bal: calculateAccountBalance(a, payments) }))
    .sort((a, b) => b.bal.outstanding - a.bal.outstanding);

  const overdueLines = balances
    .filter(item => item.bal.outstanding > 0)
    .slice(0, 12)
    .map(
      item =>
        `- ${item.account.name} (${item.account.unitNumber}، ${item.account.type === 'shop' ? 'محل' : 'شقة'}): متبقٍ ${formatCurrency(item.bal.outstanding, currency)} من أصل ${formatCurrency(item.bal.totalRequired, currency)}، مدفوع ${formatCurrency(item.bal.totalPaid, currency)}`
    );

  const expenseByCategory = new Map<string, number>();
  for (const exp of expenses) {
    const key = exp.category || 'أخرى';
    expenseByCategory.set(key, (expenseByCategory.get(key) || 0) + exp.amount);
  }
  const categoryLines = [...expenseByCategory.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([cat, total]) => `- ${cat}: ${formatCurrency(total, currency)}`);

  const recentExpenses = [...expenses]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 6)
    .map(
      e =>
        `- ${e.date || 'غير مؤرخ'} | ${e.description}: ${formatCurrency(e.amount, currency)}`
    );

  const sections = [
    `المبنى: ${building.name}`,
    `العنوان: ${building.address || 'غير محدد'}`,
    `إجمالي الوحدات: ${totalUnits} | عدد الحسابات النشطة: ${accounts.length}`,
    `إجمالي المطلوب: ${formatCurrency(fin.totalRequired, currency)}`,
    `إجمالي المحصل: ${formatCurrency(fin.totalPaid, currency)} (${collectionPct}%)`,
    `إجمالي المصاريف: ${formatCurrency(fin.totalExpenses, currency)} (${expenses.length} سند)`,
    `إجمالي المتأخرات: ${formatCurrency(fin.totalOutstanding, currency)} موزعة على ${fin.overdueAccountsCount} حساب`,
    `صافي رصيد الصندوق: ${formatCurrency(fin.netCash, currency)}`,
  ];

  if (overdueLines.length > 0) {
    sections.push(`\nالحسابات المتأخرة:\n${overdueLines.join('\n')}`);
  } else {
    sections.push('\nالحسابات المتأخرة: لا توجد متأخرات حالياً.');
  }

  if (categoryLines.length > 0) {
    sections.push(`\nالمصاريف حسب البند:\n${categoryLines.join('\n')}`);
  }

  if (recentExpenses.length > 0) {
    sections.push(`\nأحدث سندات الصرف:\n${recentExpenses.join('\n')}`);
  }

  return sections.join('\n').slice(0, 3900);
}

export async function getZaiStatus(): Promise<ZaiAssistantStatus> {
  try {
    const res = await fetch('/api/assistant/status');
    if (!res.ok) {
      return { configured: false, model: 'glm-5.3', provider: 'Z.ai' };
    }
    const data = (await res.json()) as Partial<ZaiAssistantStatus>;
    return {
      configured: Boolean(data.configured),
      model: typeof data.model === 'string' && data.model ? data.model : 'glm-5.3',
      provider: typeof data.provider === 'string' && data.provider ? data.provider : 'Z.ai',
    };
  } catch {
    return { configured: false, model: 'glm-5.3', provider: 'Z.ai' };
  }
}

export async function askZaiAssistant(
  messages: ZaiChatMessage[],
  context: string
): Promise<{ reply: string; model: string }> {
  const res = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, context }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    reply?: unknown;
    model?: unknown;
    error?: unknown;
  };

  if (!res.ok || typeof payload.reply !== 'string' || !payload.reply.trim()) {
    const message =
      typeof payload.error === 'string' && payload.error
        ? payload.error
        : 'تعذّر الاتصال بالمساعد الذكي حالياً.';
    throw new Error(message);
  }

  return {
    reply: payload.reply.trim(),
    model: typeof payload.model === 'string' && payload.model ? payload.model : 'glm-5.3',
  };
}
