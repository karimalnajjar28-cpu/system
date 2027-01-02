import React, { useState, useRef, useEffect } from 'react';
import { Building, Account, Payment, Expense } from '../../types';
import { answerBuildingQuery, AssistantMessage } from '../../services/localAssistantService';
import {
  askZaiAssistant,
  buildBuildingContextSummary,
  getZaiStatus,
  ZaiAssistantStatus,
  ZaiChatMessage,
} from '../../services/zaiAssistantService';
import {
  Bot,
  Send,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Loader2,
  Cpu,
  ShieldCheck,
} from 'lucide-react';

interface LocalAssistantProps {
  building: Building;
  accounts: Account[];
  payments: Payment[];
  expenses: Expense[];
  totalUnits: number;
}

type ExtendedMessage = AssistantMessage & {
  source?: 'zai' | 'local' | 'error';
  modelLabel?: string;
  retryQuery?: string;
};

export const LocalAssistant: React.FC<LocalAssistantProps> = ({
  building,
  accounts,
  payments,
  expenses,
  totalUnits,
}) => {
  const [status, setStatus] = useState<ZaiAssistantStatus>({
    configured: false,
    model: 'glm-5.3',
    provider: 'Z.ai',
  });
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [mode, setMode] = useState<'zai' | 'local'>('local');
  const [isSending, setIsSending] = useState(false);
  const [input, setInput] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const createWelcome = (buildingName: string, nextMode: 'zai' | 'local', model: string): ExtendedMessage => ({
    id: `init-${Date.now()}`,
    sender: 'assistant',
    text:
      nextMode === 'zai'
        ? `مرحباً بك! أنا "مساعد صندوقي الذكي" المدعوم بـ Z.ai (${model}) لعمارة "${buildingName}".\nيمكنك سؤالي باللغة الطبيعية عن الوضع المالي، أسباب ارتفاع المصاريف، خطة تحصيل المتأخرات، أو صياغة رسائل واتساب احترافية للسكان.`
        : `مرحباً بك! أنا "مساعد صندوقي" لعمارة "${buildingName}".\nأعمل الآن بالتحليل المالي المحلي الفوري على بيانات عمارتك مباشرة. فور إضافة مفتاح ZAI_API_KEY في إعدادات الخادم، سيتفعّل وضع الذكاء الاصطناعي (${model}) تلقائياً.`,
    timestamp: 'الآن',
    source: nextMode,
    modelLabel: nextMode === 'zai' ? model : 'محلي',
  });

  const [messages, setMessages] = useState<ExtendedMessage[]>([
    createWelcome(building.name, 'local', 'glm-5.3'),
  ]);

  useEffect(() => {
    let active = true;
    getZaiStatus().then(res => {
      if (!active) return;
      setStatus(res);
      setStatusLoaded(true);
      const nextMode: 'zai' | 'local' = res.configured ? 'zai' : 'local';
      setMode(nextMode);
      setMessages(prev => {
        if (prev.length === 1 && prev[0].id.startsWith('init-')) {
          return [createWelcome(building.name, nextMode, res.model)];
        }
        return prev;
      });
    });
    return () => {
      active = false;
    };
  }, [building.name]);

  useEffect(() => {
    setMessages([createWelcome(building.name, status.configured ? mode : 'local', status.model)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [building.id]);

  const quickQuestions = [
    'ما ملخص الوضع المالي الحالي وتوصياتك؟',
    'من لديه أعلى متأخرات وكيف أتابعهم؟',
    'اكتب لي رسالة واتساب لطيفة لتذكير المتأخرين',
    'حلّل المصاريف الحالية واقترح طرق التوفير',
    'كم يوجد في الصندوق حالياً؟',
    'كم إجمالي التحصيل؟',
  ];

  useEffect(() => {
    if (messages.length > 1 || isSending) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isSending]);

  const handleSend = async (queryText: string) => {
    const q = (queryText || input).trim();
    if (!q || isSending) return;

    const nowLabel = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ExtendedMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: nowLabel,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');

    const useRemote = mode === 'zai' && status.configured;
    if (!useRemote) {
      const reply = answerBuildingQuery(q, building, accounts, payments, expenses, totalUnits);
      const botMsg: ExtendedMessage = {
        id: `bot-${Date.now() + 1}`,
        sender: 'assistant',
        text: reply.text,
        timestamp: nowLabel,
        stats: reply.stats,
        source: 'local',
        modelLabel: 'محلي',
      };
      setMessages(prev => [...prev, botMsg]);
      return;
    }

    setIsSending(true);
    try {
      const apiMessages: ZaiChatMessage[] = nextHistory
        .filter(m => !m.id.startsWith('init-') && !m.id.startsWith('reset-') && m.source !== 'error')
        .slice(-12)
        .map(m => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.text,
        }));

      const context = buildBuildingContextSummary(
        building,
        accounts,
        payments,
        expenses,
        totalUnits
      );

      const res = await askZaiAssistant(apiMessages, context);
      const botMsg: ExtendedMessage = {
        id: `bot-${Date.now() + 1}`,
        sender: 'assistant',
        text: res.reply,
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        source: 'zai',
        modelLabel: res.model,
      };
      setMessages(prev => [...prev, botMsg]);
    } catch (err) {
      const errorText =
        err instanceof Error && err.message
          ? err.message
          : 'تعذّر الاتصال بخدمة Z.ai حالياً.';
      const localFallback = answerBuildingQuery(q, building, accounts, payments, expenses, totalUnits);
      const botMsg: ExtendedMessage = {
        id: `err-${Date.now() + 1}`,
        sender: 'assistant',
        text: `${errorText}\n\nالرد المحلي الفوري:\n${localFallback.text}`,
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        stats: localFallback.stats,
        source: 'error',
        modelLabel: 'احتياطي محلي',
        retryQuery: q,
      };
      setMessages(prev => [...prev, botMsg]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="bg-white rounded-[16px] border border-[#E2E8F0] shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col h-[680px] overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-[#E2E8F0] bg-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            {mode === 'zai' && status.configured ? (
              <Sparkles className="w-5 h-5" />
            ) : (
              <Bot className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                مساعد الصندوق الذكي
              </h2>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                  status.configured
                    ? 'bg-[#DCFCE7] text-[#166534]'
                    : 'bg-[#FEF3C7] text-[#92400E]'
                }`}
              >
                {statusLoaded
                  ? status.configured
                    ? `Z.ai · ${status.model} متصل`
                    : `بانتظار مفتاح Z.ai (${status.model})`
                  : 'جارٍ فحص الاتصال...'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] truncate mt-0.5">
              يحلّل بيانات المبنى النشط: <span className="font-bold text-[#0F172A]">{building.name}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Mode Switcher */}
          <div className="inline-flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-xl border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setMode('zai')}
              disabled={!status.configured}
              title={
                status.configured
                  ? 'التبديل إلى نموذج Z.ai GLM'
                  : 'يتطلب إضافة ZAI_API_KEY في إعدادات الخادم'
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                mode === 'zai' && status.configured
                  ? 'bg-[#2563EB] text-white shadow-xs cursor-pointer'
                  : status.configured
                    ? 'text-[#64748B] hover:text-[#0F172A] cursor-pointer'
                    : 'text-[#94A3B8] cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Z.ai GLM</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('local')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'local' || !status.configured
                  ? 'bg-white text-[#2563EB] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Cpu className="w-3 h-3" />
              <span>محلي فوري</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMessages([createWelcome(building.name, status.configured ? mode : 'local', status.model)]);
            }}
            className="w-9 h-9 flex items-center justify-center text-[#64748B] hover:text-[#2563EB] hover:bg-[#EFF6FF] border border-[#E2E8F0] rounded-xl transition-colors cursor-pointer"
            title="بدء محادثة جديدة"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {statusLoaded && !status.configured ? (
        <div className="bg-[#FEF3C7]/60 border-b border-[#FDE68A] px-4 py-2.5 flex items-start sm:items-center gap-2 text-xs text-[#92400E]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
          <span className="leading-relaxed">
            تم تجهيز ربط <b className="font-extrabold">Z.ai ({status.model})</b> عبر خادم محمي. أضف المفتاح باسم <bdi dir="ltr" className="font-mono font-bold">ZAI_API_KEY</bdi> في إعدادات المتغيرات السرية للخادم لتفعيل الذكاء الاصطناعي — وحالياً يمكنك استخدام التحليل المالي المحلي مباشرة.
          </span>
        </div>
      ) : (
        <div className="bg-[#F0FDFA] border-b border-[#CCFBF1] px-4 py-2 flex items-center gap-2 text-xs text-[#0F766E]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            مفتاح Z.ai محفوظ على الخادم فقط ولا يُرسل للمتصفح، ويُرفق مع كل سؤال ملخص أرقام المبنى النشط فقط دون كلمات المرور.
          </span>
        </div>
      )}

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F8FAFC]">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.sender === 'user' ? 'items-start' : 'items-end'}`}
          >
            <div
              className={`max-w-[88%] sm:max-w-[78%] rounded-2xl p-4 text-sm leading-relaxed shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
                msg.sender === 'user'
                  ? 'bg-[#2563EB] text-white rounded-br-sm'
                  : msg.source === 'error'
                    ? 'bg-white text-[#0F172A] rounded-bl-sm border border-[#FECACA]'
                    : 'bg-white text-[#0F172A] rounded-bl-sm border border-[#E2E8F0]'
              }`}
            >
              <div className="whitespace-pre-line">{msg.text}</div>

              {msg.stats && msg.stats.length > 0 && (
                <div className="mt-3 pt-3 border-t border-[#E2E8F0] grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {msg.stats.map((st, i) => (
                    <div key={i} className="p-2.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] text-center">
                      <span className="text-[10px] font-semibold text-[#64748B] block truncate">{st.label}</span>
                      <span className="text-xs font-extrabold text-[#0F172A] tabular-nums">{st.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[#64748B] mt-1 px-1">
              <span>{msg.timestamp}</span>
              {msg.sender === 'assistant' && msg.modelLabel && (
                <span className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] font-semibold">
                  {msg.modelLabel}
                </span>
              )}
              {msg.source === 'error' && msg.retryQuery && status.configured && (
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => void handleSend(msg.retryQuery!)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] border border-[#BFDBFE] font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  <span>إعادة المحاولة عبر Z.ai</span>
                </button>
              )}
            </div>
          </div>
        ))}

        {isSending && (
          <div className="flex flex-col items-end">
            <div className="bg-white border border-[#E2E8F0] rounded-2xl rounded-bl-sm px-4 py-3 text-xs text-[#475569] inline-flex items-center gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
              <span>جارٍ التفكير عبر Z.ai ({status.model})...</span>
            </div>
          </div>
        )}
        <div ref={chatBottomRef} />
      </div>

      {/* Suggested Quick Prompt Chips */}
      <div className="p-3 bg-white border-t border-[#E2E8F0] overflow-x-auto sm:overflow-visible flex sm:flex-wrap items-center gap-2 no-scrollbar">
        <span className="text-[11px] text-[#64748B] font-bold shrink-0">أسئلة سريعة:</span>
        {quickQuestions.map((q, idx) => (
          <button
            key={idx}
            type="button"
            disabled={isSending}
            onClick={() => void handleSend(q)}
            className="px-3 py-1.5 bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:text-[#2563EB] border border-[#E2E8F0] hover:border-[#BFDBFE] rounded-xl text-xs font-semibold text-[#334155] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Input */}
      <form
        onSubmit={e => {
          e.preventDefault();
          void handleSend(input);
        }}
        className="p-3 sm:p-4 bg-white border-t border-[#E2E8F0] flex items-center gap-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          disabled={isSending}
          placeholder="اسأل عن التحصيل، المتأخرات، المصاريف، أو اطلب صياغة رسالة واتساب..."
          className="flex-1 h-11 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#2563EB] transition-all placeholder:text-[#94A3B8] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!input.trim() || isSending}
          className="h-11 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
        >
          {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 rotate-180" />}
          <span>إرسال</span>
        </button>
      </form>
    </div>
  );
};
