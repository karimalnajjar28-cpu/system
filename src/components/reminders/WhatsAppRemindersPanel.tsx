import React, { useEffect, useMemo, useState } from 'react';
import { Account, Building, Payment } from '../../types';
import { calculateAccountBalance, formatCurrency } from '../../services/financialService';
import {
  ReminderLog,
  ReminderSettings,
  buildWhatsAppLink,
  DEFAULT_REMINDER_TEMPLATE,
  renderReminderMessage,
  whatsappReminderService,
} from '../../services/whatsappReminderService';
import {
  MessageCircle,
  Send,
  Copy,
  Check,
  Clock,
  Lock,
  Sparkles,
  Calendar,
  RefreshCw,
  CheckCircle2,
  Eye,
  ChevronDown,
} from 'lucide-react';
import { PlanId } from '../../data/plans';

interface WhatsAppRemindersPanelProps {
  building: Building;
  accounts: Account[];
  payments: Payment[];
  enabledForPlan: boolean;
  onSwitchToPlan: (planId: PlanId) => void;
}

const VARIABLES = [
  { key: '{name}', label: 'اسم الساكن' },
  { key: '{unit}', label: 'رقم الوحدة' },
  { key: '{amount}', label: 'المبلغ المستحق' },
  { key: '{building}', label: 'اسم المبنى' },
  { key: '{month}', label: 'الفترة' },
];

export const WhatsAppRemindersPanel: React.FC<WhatsAppRemindersPanelProps> = ({
  building,
  accounts,
  payments,
  enabledForPlan,
  onSwitchToPlan,
}) => {
  const currency = building.currency || '₪';
  const [settings, setSettings] = useState<ReminderSettings>(() =>
    whatsappReminderService.getSettings(building.id)
  );
  const [logs, setLogs] = useState<ReminderLog[]>(() =>
    whatsappReminderService.getLogs(building.id)
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [previewAccountId, setPreviewAccountId] = useState<string | null>(null);

  useEffect(() => {
    setSettings(whatsappReminderService.getSettings(building.id));
    setLogs(whatsappReminderService.getLogs(building.id));
    setPreviewAccountId(null);
  }, [building.id]);

  const overdueItems = useMemo(() => {
    return accounts
      .map(acc => {
        const balance = calculateAccountBalance(acc, payments);
        return { account: acc, balance };
      })
      .filter(item => item.balance.outstanding > 0)
      .sort((a, b) => b.balance.outstanding - a.balance.outstanding);
  }, [accounts, payments]);

  const totalOverdueAmount = overdueItems.reduce((s, i) => s + i.balance.outstanding, 0);
  const remindedTodayCount = overdueItems.filter(i =>
    logs.some(
      l =>
        l.accountId === i.account.id &&
        l.sentAt.slice(0, 10) === new Date().toISOString().slice(0, 10)
    )
  ).length;
  const pendingQueueCount = overdueItems.length - remindedTodayCount;

  const handleSaveSettings = (next: ReminderSettings) => {
    setSettings(next);
    whatsappReminderService.saveSettings(building.id, next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleInsertVariable = (token: string) => {
    handleSaveSettings({
      ...settings,
      template: `${settings.template} ${token}`.trim(),
    });
  };

  const handleCopy = async (id: string, message: string) => {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // ignore clipboard errors in restricted sandboxes
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleLogManual = (account: Account, amount: number, message: string) => {
    const entry = whatsappReminderService.addLog({
      buildingId: building.id,
      accountId: account.id,
      residentName: account.name,
      unitNumber: account.unitNumber,
      phone: account.phone,
      amount,
      message,
      mode: 'manual',
    });
    setLogs(prev => [entry, ...prev]);
  };

  const handleRunAutoBatch = () => {
    const today = new Date().toISOString().slice(0, 10);
    const pending = overdueItems.filter(
      item =>
        !logs.some(
          l => l.accountId === item.account.id && l.sentAt.slice(0, 10) === today
        )
    );
    if (pending.length === 0) {
      setBatchNotice('تم تذكير جميع السكان المتأخرين اليوم بالفعل.');
      window.setTimeout(() => setBatchNotice(null), 3000);
      return;
    }

    const created: ReminderLog[] = [];
    pending.forEach(item => {
      const msg = renderReminderMessage(settings.template, {
        account: item.account,
        building,
        amount: item.balance.outstanding,
      });
      created.push(
        whatsappReminderService.addLog({
          buildingId: building.id,
          accountId: item.account.id,
          residentName: item.account.name,
          unitNumber: item.account.unitNumber,
          phone: item.account.phone,
          amount: item.balance.outstanding,
          message: msg,
          mode: 'auto_batch',
        })
      );
    });
    setLogs(prev => [...created.reverse(), ...prev]);
    setBatchNotice(
      `تم تجهيز وتسجيل ${created.length} رسالة تذكير تلقائية للمتأخرين (وضع المعاينة المحلي — يمكن إرسال كل رسالة مباشرة عبر واتساب من القائمة أدناه).`
    );
    window.setTimeout(() => setBatchNotice(null), 5000);
  };

  const previewTarget =
    overdueItems.find(i => i.account.id === previewAccountId) || overdueItems[0];
  const previewMessage = previewTarget
    ? renderReminderMessage(settings.template, {
        account: previewTarget.account,
        building,
        amount: previewTarget.balance.outstanding,
      })
    : settings.template;

  // Upgrade Gate if user is currently on Basic plan
  if (!enabledForPlan) {
    return (
      <div className="bg-white rounded-[16px] border border-[#BFDBFE] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1 max-w-lg mx-auto">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            التذكير التلقائي عبر واتساب غير متاح في الباقة الأساسية
          </h3>
          <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
            الباقة المتقدمة وباقة الشركات تفتح لك جدولة التذكير التلقائي للمتأخرين، قوالب الرسائل القابلة للتعديل، قائمة الإرسال الجماعي، وسجل التذكيرات الكامل.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onSwitchToPlan('pro')}
            className="min-h-[42px] px-5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>جرّب الباقة المتقدمة الآن</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchToPlan('business')}
            className="min-h-[42px] px-5 py-2 bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0F172A] hover:text-[#2563EB] border border-[#E2E8F0] font-bold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
          >
            جرّب باقة الشركات
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top 3 KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">السكان المتأخرون</p>
            <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
              {overdueItems.length}
            </div>
            <p className="text-[11px] text-[#991B1B] font-semibold tabular-nums mt-0.5">
              إجمالي المتبقي: {formatCurrency(totalOverdueAmount, currency)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">تم تذكيرهم اليوم</p>
            <div className="text-2xl font-extrabold text-[#166534] tabular-nums mt-1">
              {remindedTodayCount}
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              بانتظار الإرسال: <b className="text-[#0F172A]">{pendingQueueCount}</b>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">الجدولة التلقائية</p>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  settings.enabled
                    ? 'bg-[#DCFCE7] text-[#166534]'
                    : 'bg-[#F1F5F9] text-[#64748B]'
                }`}
              >
                {settings.enabled ? 'مفعّلة' : 'متوقفة'}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-1 tabular-nums">
              يوم {settings.triggerDay} شهرياً · كل {settings.repeatEveryDays} أيام
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Automation Settings + Template Editor */}
      <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#0F172A]">
                إعدادات التذكير التلقائي عبر واتساب
              </h3>
              <p className="text-xs text-[#64748B]">
                وضع معاينة محلي — تُجهّز الرسائل وتُحفظ في السجل مع رابط إرسال مباشر عبر واتساب.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="text-xs font-bold text-[#166534] bg-[#DCFCE7] px-2.5 py-1 rounded-full">
                تم الحفظ
              </span>
            )}
            <button
              type="button"
              onClick={() => handleSaveSettings({ ...settings, enabled: !settings.enabled })}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                settings.enabled
                  ? 'bg-[#0D9488] text-white hover:bg-[#0F766E]'
                  : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
              }`}
            >
              {settings.enabled ? 'الجدولة مفعّلة' : 'تفعيل الجدولة'}
            </button>
          </div>
        </div>

        {/* Schedule Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label htmlFor="rem-day" className="block font-bold text-[#334155] mb-1.5">
              يوم بدء التذكير شهرياً
            </label>
            <input
              id="rem-day"
              type="number"
              min={1}
              max={28}
              value={settings.triggerDay}
              onChange={e =>
                handleSaveSettings({
                  ...settings,
                  triggerDay: Math.min(28, Math.max(1, Number(e.target.value) || 1)),
                })
              }
              className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 font-bold text-[#0F172A] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="rem-repeat" className="block font-bold text-[#334155] mb-1.5">
              تكرار التذكير كل (أيام)
            </label>
            <div className="relative">
              <select
                id="rem-repeat"
                value={settings.repeatEveryDays}
                onChange={e =>
                  handleSaveSettings({
                    ...settings,
                    repeatEveryDays: Number(e.target.value) || 5,
                  })
                }
                className="w-full h-10 appearance-none bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pr-3 pl-9 font-bold text-[#0F172A] cursor-pointer"
              >
                <option value={3}>كل 3 أيام</option>
                <option value={5}>كل 5 أيام</option>
                <option value={7}>أسبوعياً (7 أيام)</option>
                <option value={14}>كل أسبوعين</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
          <div>
            <label htmlFor="rem-time" className="block font-bold text-[#334155] mb-1.5">
              وقت الإرسال المفضّل
            </label>
            <input
              id="rem-time"
              type="time"
              value={settings.sendTime}
              onChange={e =>
                handleSaveSettings({ ...settings, sendTime: e.target.value || '10:00' })
              }
              className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 font-bold text-[#0F172A] tabular-nums"
            />
          </div>
        </div>

        {/* Editable Message Template */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="rem-template" className="text-xs font-bold text-[#334155]">
                قالب رسالة واتساب
              </label>
              <button
                type="button"
                onClick={() => handleSaveSettings({ ...settings, template: DEFAULT_REMINDER_TEMPLATE })}
                className="text-[11px] font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>إعادة الافتراضي</span>
              </button>
            </div>
            <textarea
              id="rem-template"
              rows={4}
              value={settings.template}
              onChange={e => handleSaveSettings({ ...settings, template: e.target.value })}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 text-xs text-[#0F172A] leading-relaxed focus:bg-white"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#64748B] font-semibold">إدراج متغير:</span>
              {VARIABLES.map(v => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => handleInsertVariable(v.key)}
                  className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] text-[11px] font-bold cursor-pointer transition-colors"
                >
                  {v.label} (<bdi dir="ltr">{v.key}</bdi>)
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F0FDFA] border border-[#99F6E4] rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#0F766E]">
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  معاينة الرسالة
                </span>
                {previewTarget && <span>{previewTarget.account.unitNumber}</span>}
              </div>
              <p className="text-xs text-[#134E4A] leading-relaxed bg-white rounded-xl p-3 border border-[#CCFBF1]">
                {previewMessage}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRunAutoBatch}
              className="w-full min-h-[42px] bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold rounded-xl text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>تشغيل التذكير التلقائي للمتأخرين ({pendingQueueCount})</span>
            </button>
          </div>
        </div>

        {batchNotice && (
          <div className="p-3 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-xs font-bold text-[#166534] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{batchNotice}</span>
          </div>
        )}
      </div>

      {/* Overdue Queue Table */}
      <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
              قائمة التذكير للمتأخرين
            </h3>
            <p className="text-xs text-[#64748B]">
              أرسل التذكير مباشرة عبر واتساب أو انسخ نص الرسالة لكل وحدة متأخرة.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-4 font-bold whitespace-nowrap">الساكن</th>
                <th className="py-3 px-4 font-bold whitespace-nowrap">الوحدة</th>
                <th className="py-3 px-4 font-bold whitespace-nowrap">الهاتف</th>
                <th className="py-3 px-4 font-bold whitespace-nowrap">المبلغ المتأخر</th>
                <th className="py-3 px-4 font-bold whitespace-nowrap">حالة التذكير</th>
                <th className="py-3 px-4 font-bold text-center whitespace-nowrap">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {overdueItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#166534] font-bold">
                    ممتاز! لا توجد أي وحدات متأخرة عن السداد في هذا المبنى حالياً.
                  </td>
                </tr>
              ) : (
                overdueItems.map(({ account, balance }) => {
                  const message = renderReminderMessage(settings.template, {
                    account,
                    building,
                    amount: balance.outstanding,
                  });
                  const waLink = buildWhatsAppLink(account.phone, message);
                  const lastLog = logs.find(l => l.accountId === account.id);
                  const remindedToday =
                    lastLog?.sentAt.slice(0, 10) === new Date().toISOString().slice(0, 10);

                  return (
                    <tr key={account.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-4 font-bold text-[#0F172A] whitespace-nowrap">
                        {account.name}
                      </td>
                      <td className="py-3 px-4 text-[#475569] whitespace-nowrap">
                        {account.unitNumber}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#64748B] whitespace-nowrap" dir="ltr">
                        {account.phone || 'غير مسجل'}
                      </td>
                      <td className="py-3 px-4 font-extrabold text-[#991B1B] tabular-nums whitespace-nowrap">
                        {formatCurrency(balance.outstanding, currency)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {remindedToday ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#166534]">
                            تم التذكير اليوم
                          </span>
                        ) : lastLog ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#92400E] tabular-nums">
                            آخر تذكير: {lastLog.sentAt.slice(0, 10)}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#991B1B]">
                            جاهز للإرسال
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewAccountId(account.id)}
                            title="معاينة الرسالة"
                            className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#475569] hover:text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(account.id, message)}
                            title="نسخ نص الرسالة"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#F1F5F9] font-bold text-[11px] cursor-pointer"
                          >
                            {copiedId === account.id ? (
                              <>
                                <Check className="w-3 h-3 text-[#166534]" />
                                <span className="text-[#166534]">تم</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>نسخ</span>
                              </>
                            )}
                          </button>
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleLogManual(account, balance.outstanding, message)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-[11px] transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>إرسال واتساب</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Logs */}
      {logs.length > 0 && (
        <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-5 space-y-3">
          <h4 className="text-sm font-extrabold text-[#0F172A]">سجل التذكيرات الأخيرة</h4>
          <div className="divide-y divide-[#F1F5F9] text-xs">
            {logs.slice(0, 6).map(log => (
              <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      log.mode === 'auto_batch'
                        ? 'bg-[#EFF6FF] text-[#2563EB]'
                        : 'bg-[#DCFCE7] text-[#166534]'
                    }`}
                  >
                    {log.mode === 'auto_batch' ? 'تلقائي' : 'يدوي'}
                  </span>
                  <span className="font-bold text-[#0F172A] truncate">{log.residentName}</span>
                  <span className="text-[#64748B]">· {log.unitNumber}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums text-[#64748B] shrink-0">
                  <span className="font-bold text-[#0F172A]">{formatCurrency(log.amount, currency)}</span>
                  <span dir="ltr">{log.sentAt.slice(0, 16).replace('T', ' ')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
