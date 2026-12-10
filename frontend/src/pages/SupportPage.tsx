import React, { useEffect, useState } from 'react';
import { toast } from '../components/Toast';
import { useLocation, useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { SupportImage } from '../components/SupportImage';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Send, Paperclip, Clock, AlertCircle, Plus } from 'lucide-react';

export const SupportPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // New Ticket Form State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Reply state
  const [replyText, setReplyText] = useState('');
  const [replyAttachment, setReplyAttachment] = useState<File | null>(null);
  const [replying, setReplying] = useState(false);

  useEffect(() => {
    fetchTickets();
  }, []);

  useEffect(() => {
    const state = location.state as { registrationSubmitted?: boolean; newTicket?: { subject: string; message: string; priority?: string } } | null;
    if (state?.registrationSubmitted) setNotice(t.registration_sent);
    if (state?.newTicket) {
      setSubject(state.newTicket.subject);
      setMessage(state.newTicket.message);
      setPriority(state.newTicket.priority || 'MEDIUM');
      setShowCreateModal(true);
    }
    if (state) navigate('/support', { replace: true });
  }, [location.key, location.state, navigate, t.registration_sent]);

  const fetchTickets = () => {
    apiClient.get('/support/tickets/')
      .then(res => {
        const list = res.data.results || res.data || [];
        setTickets(list);
        if (list.length > 0 && !selectedTicket) {
          setSelectedTicket(list[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() && !attachment) return;
    setCreating(true);

    const formData = new FormData();
    formData.append('subject', subject);
    formData.append('message', message);
    formData.append('priority', priority);
    if (attachment) {
      formData.append('attachment', attachment);
    }

    try {
      const res = await apiClient.post('/support/tickets/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setShowCreateModal(false);
      setSubject('');
      setMessage('');
      setAttachment(null);
      setSelectedTicket(res.data);
      setTickets((current) => [res.data, ...current.filter((ticket) => ticket.id !== res.data.id)]);
    } catch {
      toast(t.support_error_send, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleSendReply = async () => {
    if ((!replyText.trim() && !replyAttachment) || !selectedTicket) return;
    setReplying(true);

    try {
      const formData = new FormData();
      formData.append('message', replyText.trim());
      if (replyAttachment) formData.append('attachment', replyAttachment);
      await apiClient.post(`/support/tickets/${selectedTicket.id}/reply/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setReplyText('');
      setReplyAttachment(null);
      // Reload ticket detail
      const res = await apiClient.get(`/support/tickets/${selectedTicket.id}/`);
      setSelectedTicket(res.data);
      fetchTickets();
    } catch {
      toast(t.support_error_reply, 'error');
    } finally {
      setReplying(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'NEW':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">{t.status_new}</span>;
      case 'IN_PROGRESS':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700">{t.status_progress}</span>;
      case 'RESOLVED':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">{t.status_resolved}</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">{t.status_closed}</span>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 dark:[&_.bg-white]:bg-slate-900 dark:[&_.bg-slate-50]:bg-slate-800 dark:[&_h1]:text-white dark:[&_h3]:text-white dark:[&_h4]:text-white dark:[&_input]:bg-slate-800 dark:[&_input]:text-white dark:[&_input]:border-slate-700 dark:[&_textarea]:bg-slate-800 dark:[&_textarea]:text-white dark:[&_textarea]:border-slate-700 dark:[&_select]:bg-slate-800 dark:[&_select]:text-white dark:[&_select]:border-slate-700">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.support_title}</h1>
          <p className="text-xs text-slate-500 mt-1">
            {t.support_subtitle}
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition"
        >
          <Plus className="w-4 h-4" />
          <span>{t.new_request}</span>
        </button>
      </div>

      {notice && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center text-xs font-bold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">{notice}</div>}

      {/* Main Tickets Interface: Left List, Right Chat Details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left: Tickets List */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col h-[600px]">
          <div className="p-4 border-b border-slate-100 bg-slate-50 font-bold text-xs text-slate-700">
            {t.my_requests} ({tickets.length})
          </div>

          <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
            {tickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                {t.no_requests}
              </div>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTicket(t)}
                  className={`p-4 cursor-pointer hover:bg-slate-50 transition ${
                    selectedTicket?.id === t.id ? 'bg-brand-50/60 border-l-4 border-brand-600' : ''
                  }`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-[10px] text-slate-400 font-mono">#{t.id}</span>
                    {getStatusBadge(t.status)}
                  </div>
                  <h4 className="font-bold text-xs text-slate-900 line-clamp-1">{t.subject}</h4>
                  <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{t.message}</p>
                  <span className="text-[10px] text-slate-400 block mt-2">
                    {new Date(t.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Selected Ticket Detail & Chat */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col h-[600px]">
          {selectedTicket ? (
            <>
              {/* Header */}
              <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-mono font-bold text-brand-600">#{selectedTicket.id}</span>
                    <h3 className="font-extrabold text-sm text-slate-900">{selectedTicket.subject}</h3>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {t.request_sent}: {new Date(selectedTicket.created_at).toLocaleString()}
                  </span>
                </div>
                {getStatusBadge(selectedTicket.status)}
              </div>

              {/* Message Feed */}
              <div className="p-5 flex-1 overflow-y-auto space-y-4 text-xs">
                {/* Initial Ticket Message */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center text-[10px] text-slate-400">
                    <span className="font-bold text-slate-700">{t.your_request_label}</span>
                    <span>{new Date(selectedTicket.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">{selectedTicket.message}</p>
                  <SupportImage url={selectedTicket.attachment} alt="Murojaat rasmi" />
                </div>

                {/* Replies */}
                {selectedTicket.replies?.map((reply: any) => (
                  <div
                    key={reply.id}
                    className={`p-4 rounded-2xl border space-y-2 max-w-xl ${
                      reply.is_admin_reply
                        ? 'bg-blue-50/70 border-blue-200 mr-auto'
                        : 'bg-emerald-50/70 border-emerald-200 ml-auto'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[10px] text-slate-500">
                      <span className="font-bold text-slate-800">
                        {reply.is_admin_reply ? t.admin_reply : t.you}
                      </span>
                      <span>{new Date(reply.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">{reply.message}</p>
                    <SupportImage url={reply.attachment} alt="Yuborilgan rasm" />
                  </div>
                ))}
              </div>

              {/* Reply Input Box */}
              <div className="p-3 border-t border-slate-100 bg-white flex items-center space-x-2">
                <label className="cursor-pointer rounded-xl p-2.5 text-slate-500 hover:bg-slate-100" title="Rasm biriktirish">
                  <Paperclip className="w-4 h-4" />
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => setReplyAttachment(e.target.files?.[0] || null)} />
                </label>
                {replyAttachment && <span className="max-w-24 truncate text-[10px] text-slate-500">{replyAttachment.name}</span>}
                <input
                  type="text"
                  placeholder={t.write_reply}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendReply()}
                  className="flex-1 px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button
                  onClick={handleSendReply}
                  disabled={(!replyText.trim() && !replyAttachment) || replying}
                  className="p-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-sm transition disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              {t.your_request}: {t.no_requests}
            </div>
          )}
        </div>
      </div>

      {/* Create Ticket Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">{t.new_request_title}</h3>

            <form onSubmit={handleCreateTicket} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{t.request_subject}</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={t.subject_placeholder}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">{t.priority}</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="LOW">{t.priority_low}</option>
                  <option value="MEDIUM">{t.priority_medium}</option>
                  <option value="HIGH">{t.priority_high}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">{t.message}</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t.message_placeholder}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rasm biriktirish (ixtiyoriy)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                  className="w-full text-slate-500 text-xs"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={creating || (!message.trim() && !attachment)}
                  className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-sm transition"
                >
                  {creating ? t.loading : t.send}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
                >
                  Bekor qilish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
