import React, { useCallback, useEffect, useState } from 'react';
import { ImagePlus, RefreshCw, Send } from 'lucide-react';
import apiClient from '../api/client';
import { SupportImage } from './SupportImage';

type Ticket = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  subject: string;
  message: string;
  attachment: string | null;
  status: string;
  created_at: string;
  replies: Array<{
    id: number;
    username: string;
    first_name: string;
    last_name: string;
    message: string;
    attachment: string | null;
    is_admin_reply: boolean;
    created_at: string;
  }>;
};

export const SuperadminSupportInbox: React.FC = () => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [message, setMessage] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadTickets = useCallback(async (preferredId?: number, requestedPage = page) => {
    setLoading(true);
    try {
      const response = await apiClient.get('/support/tickets/', { params: { scope: 'all', page: requestedPage } });
      const rows: Ticket[] = response.data.results || response.data || [];
      setTickets(rows);
      setTotalCount(response.data.count ?? rows.length);
      setPage(requestedPage);
      const next = rows.find((ticket) => ticket.id === (preferredId || selected?.id)) || rows[0] || null;
      setSelected(next);
    } catch {
      setError('Murojaatlarni yuklab bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  }, [page, selected?.id]);

  useEffect(() => { void loadTickets(); }, []);

  const sendReply = async () => {
    if (!selected || (!message.trim() && !image) || sending) return;
    setSending(true);
    setError('');
    try {
      const payload = new FormData();
      payload.append('message', message.trim());
      if (image) payload.append('attachment', image);
      await apiClient.post(`/support/tickets/${selected.id}/reply/`, payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessage('');
      setImage(null);
      await loadTickets(selected.id);
    } catch (err: any) {
      setError(err.response?.data?.attachment?.[0] || err.response?.data?.detail || 'Javobni yuborib bo‘lmadi. Rasm 10 MB dan kichik bo‘lishi kerak.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="grid min-h-[620px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-3">
      <div className="flex min-h-64 flex-col border-b border-slate-200 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 p-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Foydalanuvchi murojaatlari</h3>
            <p className="mt-1 text-[11px] text-slate-500">Faqat superadmin ko‘radi · {totalCount} ta</p>
          </div>
          <button onClick={() => void loadTickets()} className="rounded-lg p-2 text-slate-500 hover:bg-white" title="Yangilash">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
          {tickets.map((ticket) => (
            <button key={ticket.id} onClick={() => setSelected(ticket)} className={`w-full p-4 text-left transition hover:bg-slate-50 ${selected?.id === ticket.id ? 'border-l-4 border-red-600 bg-red-50/50' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-slate-800">{ticket.first_name || ticket.username} {ticket.last_name}</span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500">{ticket.status}</span>
              </div>
              <p className="mt-1 truncate text-xs font-semibold text-slate-700">{ticket.subject}</p>
              <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{ticket.message || 'Rasm yuborildi'}</p>
              <p className="mt-2 text-[9px] text-slate-400">{new Date(ticket.created_at).toLocaleString()}</p>
            </button>
          ))}
          {!loading && tickets.length === 0 && <p className="p-6 text-center text-xs text-slate-400">Hozircha murojaat yo‘q.</p>}
        </div>
        {totalCount > 20 && <div className="flex items-center justify-between border-t border-slate-100 p-3 text-[10px] text-slate-500">
          <button disabled={page <= 1 || loading} onClick={() => void loadTickets(undefined, page - 1)} className="rounded-lg px-2 py-1 font-bold hover:bg-slate-100 disabled:opacity-40">Oldingi</button>
          <span>{page} / {Math.ceil(totalCount / 20)}</span>
          <button disabled={page >= Math.ceil(totalCount / 20) || loading} onClick={() => void loadTickets(undefined, page + 1)} className="rounded-lg px-2 py-1 font-bold hover:bg-slate-100 disabled:opacity-40">Keyingi</button>
        </div>}
      </div>

      <div className="flex min-h-[540px] flex-col md:col-span-2">
        {selected ? <>
          <div className="border-b border-slate-100 bg-slate-50 p-4">
            <h4 className="text-sm font-extrabold text-slate-900">{selected.subject}</h4>
            <p className="mt-1 text-[11px] text-slate-500">{selected.first_name} {selected.last_name} · @{selected.username} · #{selected.id}</p>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
            <article className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm border border-blue-100 bg-blue-50 p-3 text-slate-800">
              <p className="mb-1 text-[10px] font-bold text-blue-700">{selected.first_name || selected.username} · {new Date(selected.created_at).toLocaleString()}</p>
              {selected.message && <p className="whitespace-pre-wrap text-xs leading-relaxed">{selected.message}</p>}
              <SupportImage url={selected.attachment} alt="Rasm" className="max-h-72 max-w-full rounded-xl object-contain" />
            </article>
            {selected.replies?.map((reply) => (
              <article key={reply.id} className={`max-w-[88%] rounded-2xl border p-3 ${reply.is_admin_reply ? 'mr-auto rounded-tl-sm border-red-100 bg-red-50 text-slate-800' : 'ml-auto rounded-tr-sm border-blue-100 bg-blue-50 text-slate-800'}`}>
                <p className="mb-1 text-[10px] font-bold text-slate-500">{reply.is_admin_reply ? 'Superadmin' : (reply.first_name || reply.username)} · {new Date(reply.created_at).toLocaleString()}</p>
                {reply.message && <p className="whitespace-pre-wrap text-xs leading-relaxed">{reply.message}</p>}
                <SupportImage url={reply.attachment} alt="Rasm" className="max-h-72 max-w-full rounded-xl object-contain" />
              </article>
            ))}
          </div>
          {error && <p role="alert" className="px-4 text-xs text-red-600">{error}</p>}
          <div className="flex items-end gap-2 border-t border-slate-100 p-3">
            <label className="cursor-pointer rounded-xl p-2.5 text-slate-500 hover:bg-slate-100" title="Rasm biriktirish">
              <ImagePlus className="h-4 w-4" />
              <input type="file" accept="image/*" className="hidden" onChange={(event) => setImage(event.target.files?.[0] || null)} />
            </label>
            <div className="min-w-0 flex-1">
              {image && <p className="mb-1 truncate text-[10px] text-slate-500">{image.name}</p>}
              <textarea rows={1} value={message} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendReply(); }
              }} placeholder="Javob yozing..." className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs outline-none focus:ring-2 focus:ring-red-500" />
            </div>
            <button onClick={() => void sendReply()} disabled={sending || (!message.trim() && !image)} className="rounded-xl bg-red-600 p-2.5 text-white shadow transition hover:bg-red-700 disabled:opacity-50" title="Yuborish">
              <Send className="h-4 w-4" />
            </button>
          </div>
        </> : <div className="flex flex-1 items-center justify-center text-xs text-slate-400">{loading ? 'Yuklanmoqda...' : 'Murojaatni tanlang'}</div>}
      </div>
    </section>
  );
};
