import React, { useEffect, useState, useRef } from 'react';
import { toast } from '../components/Toast';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Bot, Send, Sparkles, AlertCircle, User, RotateCcw } from 'lucide-react';

export const AIAssistantPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [conversations, setConversations] = useState<any[]>([]);
  const [currentConversation, setCurrentConversation] = useState<any | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentConversation?.messages]);

  const loadConversations = async () => {
    try {
      const res = await apiClient.get('/ai/conversations/');
      const list = res.data.results || res.data || [];
      setConversations(list);
      if (list.length > 0) {
        setCurrentConversation(list[0]);
      } else {
        createNewChat();
      }
    } catch {
      // error
    }
  };

  const createNewChat = async () => {
    try {
      const res = await apiClient.post('/ai/conversations/', {
        title: t.new_chat
      });
      setConversations([res.data, ...conversations]);
      setCurrentConversation(res.data);
    } catch {
      // error
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputMessage.trim() || !currentConversation || sending) return;

    const userText = inputMessage.trim();
    setInputMessage('');
    setSending(true);

    // Optimistically show user message
    const tempUserMsg = { id: Date.now(), sender: 'USER', content: userText };
    setCurrentConversation((prev: any) => ({
      ...prev,
      messages: [...(prev?.messages || []), tempUserMsg]
    }));

    try {
      const res = await apiClient.post(`/ai/conversations/${currentConversation.id}/send_message/`, {
        message: userText
      });

      setCurrentConversation((prev: any) => ({
        ...prev,
        messages: [...(prev?.messages || []).filter((m: any) => m.id !== tempUserMsg.id), res.data.user_message, res.data.assistant_message]
      }));

      setQuotaInfo(`${t.ai_quota}: ${res.data.remaining_requests}`);
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || t.ai_error;
      toast(errorMsg, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">{t.ai_title}</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {t.ai_subtitle}
          </p>
        </div>

        <button
          onClick={createNewChat}
          className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition"
        >
          <RotateCcw className="w-3.5 h-3.5 text-brand-600" />
          <span>{t.new_chat}</span>
        </button>
      </div>

      {/* Disclaimer Alert */}
      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs text-amber-900">
        <div className="flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>{t.ai_disclaimer}</span>
        </div>
        {quotaInfo && (
          <span className="font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-lg text-[11px]">
            {quotaInfo}
          </span>
        )}
      </div>

      {/* Chat Container */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[550px]">
        {/* Messages Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          {(!currentConversation?.messages || currentConversation.messages.length === 0) ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 text-slate-400">
              <div className="w-16 h-16 rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Sparkles className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="font-bold text-sm text-slate-800">{t.ai_greeting}</h3>
                <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                  {t.ai_greeting_text}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 justify-center max-w-md pt-2">
                {[
                  "Aholi punktlarida ruxsat etilgan tezlik qancha?",
                  "2.1 'Asosiy yo'l' belgisi qanday huquq beradi?",
                  "Teng ahamiyatli chorrahada kim birinchi o'tadi?",
                ].map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setInputMessage(prompt);
                    }}
                    className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 text-xs transition"
                  >
                    "{prompt}"
                  </button>
                ))}
              </div>
            </div>
          ) : (
            currentConversation.messages.map((msg: any) => {
              const isUser = msg.sender === 'USER';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start space-x-2.5 max-w-2xl ${
                    isUser ? 'ml-auto flex-row-reverse space-x-reverse' : 'mr-auto'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                    isUser ? 'bg-brand-600 text-white' : 'bg-indigo-600 text-white'
                  }`}>
                    {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>

                  <div className={`p-4 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 shadow-sm'
                  }`}>
                    {msg.content}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form onSubmit={handleSendMessage} className="p-4 bg-slate-50 border-t border-slate-100 flex items-center space-x-2">
          <input
            type="text"
            placeholder={t.ai_placeholder}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            disabled={sending}
            className="flex-1 px-4 py-3 text-xs bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-inner"
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || sending}
            className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl shadow-md transition disabled:opacity-40 flex items-center justify-center"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
