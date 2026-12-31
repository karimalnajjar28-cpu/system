import { Building, Account, Payment, Expense, BuildingFinancialSummary } from '../types';
import { calculateBuildingFinancials, calculateAccountBalance, formatCurrency } from './financialService';

export interface AssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  stats?: {
    label: string;
    value: string;
  }[];
}

/**
 * Local rule-based financial analyzer for the active building
 */
export function answerBuildingQuery(
  query: string,
  building: Building,
  accounts: Account[],
  payments: Payment[],
  expenses: Expense[],
  totalUnits: number
): { text: string; stats?: { label: string; value: string }[] } {
  const q = query.trim().toLowerCase();
  const financials: BuildingFinancialSummary = calculateBuildingFinancials(accounts, payments, expenses, totalUnits);
  const accountBalances = accounts.map(a => calculateAccountBalance(a, payments));
  const overdueAccounts = accountBalances.filter(a => a.outstanding > 0);
  const currency = building.currency || '₪';

  // 1. كم إجمالي التحصيل؟ / التحصيل / المدفوع
  if (q.includes('تحصيل') || q.includes('مدفوع') || q.includes('مجموع الدفعات')) {
    return {
      text: `إجمالي المبالغ المحصلة في "${building.name}" حتى الآن يبلغ ${formatCurrency(financials.totalPaid, currency)}، من أصل إجمالي مطلوب قدره ${formatCurrency(financials.totalRequired, currency)}. نسبة التحصيل الحالية هي ${Math.round((financials.totalPaid / (financials.totalRequired || 1)) * 100)}%.`,
      stats: [
        { label: 'إجمالي المحصل', value: formatCurrency(financials.totalPaid, currency) },
        { label: 'إجمالي المطلوب', value: formatCurrency(financials.totalRequired, currency) },
        { label: 'نسبة الإنجاز', value: `${Math.round((financials.totalPaid / (financials.totalRequired || 1)) * 100)}%` },
      ],
    };
  }

  // 2. كم إجمالي المصاريف؟ / المصاريف / النفقات
  if (q.includes('مصاريف') || q.includes('مصروف') || q.includes('نفقات')) {
    const highestExpense = [...expenses].sort((a, b) => b.amount - a.amount)[0];
    return {
      text: `إجمالي المصاريف والنفقات المسجلة في "${building.name}" يبلغ ${formatCurrency(financials.totalExpenses, currency)}. تم تسجيل ${expenses.length} عملية صرف حتى اللحظة.`,
      stats: [
        { label: 'إجمالي المصاريف', value: formatCurrency(financials.totalExpenses, currency) },
        { label: 'عدد سندات الصرف', value: `${expenses.length}` },
        { label: 'أعلى بند مصروف', value: highestExpense ? `${highestExpense.description} (${formatCurrency(highestExpense.amount, currency)})` : 'لا يوجد' },
      ],
    };
  }

  // 3. كم المتبقي؟ / المتأخرات / الديون
  if (q.includes('المتبقي') || q.includes('متأخرات') || q.includes('ديون') || q.includes('غير مسدد')) {
    return {
      text: `إجمالي المبالغ المتبقية والمتأخرة على السكان والمحلات يبلغ ${formatCurrency(financials.totalOutstanding, currency)}، موزعة على ${financials.overdueAccountsCount} حساب غير مكتمل التسديد.`,
      stats: [
        { label: 'إجمالي المتأخرات', value: formatCurrency(financials.totalOutstanding, currency) },
        { label: 'عدد الحسابات المتأخرة', value: `${financials.overdueAccountsCount}` },
      ],
    };
  }

  // 4. كم يوجد في الصندوق؟ / رصيد الصندوق / صافي الصندوق / السيولة
  if (q.includes('في الصندوق') || q.includes('رصيد') || q.includes('صافي') || q.includes('سيولة') || q.includes('كاش')) {
    const statusNote = financials.netCash >= 0 ? 'رصيد إيجابي ومستقر' : 'تنبيه: عجز في الصندوق بحاجة لتسريع التحصيل';
    return {
      text: `صافي الرصيد النقدي المتوفر حالياً في صندوق "${building.name}" هو ${formatCurrency(financials.netCash, currency)} (التحصيلات مطروحاً منها المصاريف). حالة الصندوق: ${statusNote}.`,
      stats: [
        { label: 'الرصيد النقدي الفعلي', value: formatCurrency(financials.netCash, currency) },
        { label: 'إجمالي الدخل', value: formatCurrency(financials.totalPaid, currency) },
        { label: 'إجمالي الصرف', value: formatCurrency(financials.totalExpenses, currency) },
      ],
    };
  }

  // 5. من لديه أعلى متأخرات؟
  if (q.includes('أعلى متأخرات') || q.includes('أكثر واحد متأخر') || q.includes('أكبر دين') || q.includes('من عليه فلوس')) {
    const sortedOverdue = [...overdueAccounts].sort((a, b) => b.outstanding - a.outstanding);
    if (sortedOverdue.length === 0) {
      return {
        text: `ممتاز! جميع السكان والمحلات مسددين لاشتراكاتهم بالكامل، ولا توجد أي متأخرات مسجلة في "${building.name}".`,
      };
    }

    const top = sortedOverdue.slice(0, 3);
    const topText = top.map((a, i) => `${i + 1}. ${a.name} (${a.unitNumber}): ${formatCurrency(a.outstanding, currency)}`).join('\n');

    return {
      text: `الحسابات التي لديها أعلى متأخرات حالياً هي:\n${topText}`,
      stats: top.map(a => ({
        label: `${a.unitNumber} - ${a.name.split(' ')[0]}`,
        value: formatCurrency(a.outstanding, currency),
      })),
    };
  }

  // 6. كم عدد الحسابات المتأخرة؟
  if (q.includes('عدد الحسابات المتأخرة') || q.includes('كم واحد متأخر') || q.includes('كم شقة متأخرة')) {
    const percentage = Math.round((financials.overdueAccountsCount / (financials.totalAccounts || 1)) * 100);
    return {
      text: `عدد الحسابات المتأخرة في "${building.name}" هو ${financials.overdueAccountsCount} من أصل ${financials.totalAccounts} حساب مسجل (حوالي ${percentage}% من الحسابات).`,
      stats: [
        { label: 'متأخرون', value: `${financials.overdueAccountsCount}` },
        { label: 'مسددون بالكامل', value: `${financials.totalAccounts - financials.overdueAccountsCount}` },
        { label: 'إجمالي الحسابات', value: `${financials.totalAccounts}` },
      ],
    };
  }

  // 7. ما ملخص هذا الشهر؟ / تقرير عام / ملخص
  if (q.includes('ملخص') || q.includes('تقرير') || q.includes('شهر') || q.includes('نظرة عامة')) {
    return {
      text: `تقرير الصندوق لـ "${building.name}":\n- إجمالي المطلوب: ${formatCurrency(financials.totalRequired, currency)}\n- إجمالي المحصل: ${formatCurrency(financials.totalPaid, currency)}\n- إجمالي المصاريف: ${formatCurrency(financials.totalExpenses, currency)}\n- صافي الصندوق المتوفر: ${formatCurrency(financials.netCash, currency)}\n- عدد الحسابات المتأخرة: ${financials.overdueAccountsCount}.`,
      stats: [
        { label: 'الرصيد الصافي', value: formatCurrency(financials.netCash, currency) },
        { label: 'نسبة التحصيل', value: `${Math.round((financials.totalPaid / (financials.totalRequired || 1)) * 100)}%` },
        { label: 'المتأخرات', value: formatCurrency(financials.totalOutstanding, currency) },
      ],
    };
  }

  // Fallback answer
  return {
    text: `أهلاً بك! بصفتي المساعد المالي المحلي لصندوق "${building.name}"، يمكنني الإجابة بدقة من واقع البيانات المسجلة على أسئلة مثل:\n• كم إجمالي التحصيل؟\n• كم إجمالي المصاريف؟\n• كم المتبقي والمتأخرات؟\n• كم يوجد في الصندوق (صافي الرصيد)؟\n• من لديه أعلى متأخرات؟\n• ما ملخص الصندوق؟`,
  };
}
