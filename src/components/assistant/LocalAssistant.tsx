import React, { useState, useRef, useEffect } from 'react';
import { Building, Account, Payment, Expense } from '../../types';
import { answerBuildingQuery, AssistantMessage } from '../../services/localAssistantService';
import { Bot, Send, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';

interface LocalAssistantProps {
  building: Building;
  accounts: Account[];
  payments: Payment[];
  expenses: Expense[];
  totalUnits: number;
}

export const LocalAssistant: React.FC<LocalAssistantProps> = ({
  building,
  accounts,
  payments,
  expenses,
  totalUnits,
}) => {
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'init-1',
      sender: 'assistant',
      text: `مرحباً بك! أنا "مساعد الصندوق" المحلي لعمارة "${building.name}".\nأنا نظام حسابي محلي يقوم بتحليل بيانات المشتركين والمصاريف والتحصيلات في جهازك مباشرة لتقديم إحصائيات فورية ودقيقة.`,
      timestamp: 'الآن',
    },
  ]);
  const [input, setInput] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const quickQuestions = [
    'كم إجمالي التحصيل؟',
    'كم إجمالي المصاريف؟',
    'كم المتبقي والمتأخرات؟',
    'كم يوجد في الصندوق؟',
    'من لديه أعلى متأخرات؟',
    'كم عدد الحسابات المتأخرة؟',
    'ما ملخص هذا الشهر؟',
  ];

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (queryText: string) => {
    const q = queryText || input;
    if (!q.trim()) return;

    const userMsg: AssistantMessage = {
      id: 'user-' + Date.now(),
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    };

    const reply = answerBuildingQuery(q, building, accounts, payments, expenses, totalUnits);

    const botMsg: AssistantMessage = {
      id: 'bot-' + Date.now(),
      sender: 'assistant',
      text: reply.text,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      stats: reply.stats,
    };

    setMessages(prev => [...prev, userMsg, botMsg]);
    setInput('');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[650px] overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-700">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-800">مساعد الصندوق المالي المحلي</h2>
              <span className="text-[11px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono">
                محلي 100% · معتمد على البيانات
              </span>
            </div>
            <p className="text-xs text-slate-500">
              يجيب مباشرة من واقع السجلات الحالية لمبنى: <span className="font-semibold text-slate-700">{building.name}</span>
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            setMessages([
              {
                id: 'reset-' + Date.now(),
                sender: 'assistant',
                text: `تم تحديث المحادثة. يمكنك توجيه أي استفسار مالي حول "${building.name}".`,
                timestamp: 'الآن',
              },
            ]);
          }}
          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 rounded-lg transition-colors"
          title="بدء محادثة جديدة"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Transparency Banner */}
      <div className="bg-blue-50/70 border-b border-blue-100 px-4 py-2 flex items-center gap-2 text-xs text-blue-900">
        <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
        <span>
          هذا المساعد مالي وقاعدي (Rule-based) يعمل بدون خوادم خارجية لحماية خصوصية وسرية أرقام حسابات بنايتكم.
        </span>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-slate-900 text-white rounded-br-xs'
                  : 'bg-slate-100 text-slate-800 rounded-bl-xs border border-slate-200/70'
              }`}
            >
              <div className="whitespace-pre-line text-sm">{msg.text}</div>

              {msg.stats && msg.stats.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200/60 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {msg.stats.map((st, i) => (
                    <div key={i} className="p-2 bg-white/90 rounded-lg border border-slate-200 text-center">
                      <span className="text-[10px] text-slate-500 block truncate">{st.label}</span>
                      <span className="text-xs font-bold text-slate-900">{st.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.timestamp}</span>
          </div>
        ))}
        <div ref={chatBottomRef} />
      </div>

      {/* Suggested Quick Prompt Chips */}
      <div className="p-3 bg-slate-50 border-t border-slate-100 overflow-x-auto flex items-center gap-2 no-scrollbar">
        <span className="text-[11px] text-slate-400 font-bold shrink-0">أسئلة سريعة:</span>
        {quickQuestions.map((q, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(q)}
            className="px-2.5 py-1 bg-white hover:bg-amber-50 hover:text-amber-800 border border-slate-200 hover:border-amber-300 rounded-lg text-xs text-slate-700 transition-colors whitespace-nowrap shrink-0 shadow-2xs"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Input */}
      <form
        onSubmit={e => {
          e.preventDefault();
          handleSend(input);
        }}
        className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="اكتب استفسارك هنا (مثلاً: كم إجمالي التحصيل؟ كم يوجد في الصندوق؟)"
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500 transition-all placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
        >
          <span>إرسال</span>
          <Send className="w-3.5 h-3.5 rotate-180" />
        </button>
      </form>
    </div>
  );
};
