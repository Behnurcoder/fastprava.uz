import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot, CheckCircle2, Crown, Globe, Loader2, Megaphone, MessageSquare,
  Palette, Plus, RefreshCw, Send, Shield, Sparkles, Trash2, UserPlus, Wifi, Wrench, XCircle,
} from 'lucide-react';
import apiClient from '../api/client';

type Status = {
  configured: boolean;
  online: boolean;
  last_poll_at?: string | null;
  last_error?: string;
  bot_username: string;
  bot_name: string;
  maintenance: {
    enabled: boolean;
    updated_at?: string | null;
    updated_by?: string | null;
  };
  channel: { id: string; title: string; url: string };
  required_channels: { id: string; title: string; url: string }[];
  main_channel_ok?: boolean | null;
  required_count?: number;
  premium_emoji: Record<string, { id: string; fallback: string }>;
  superadmin_ids: number[];
  button_color: string;
  stats: {
    bot_users: number;
    bot_admins: number;
    site_admins: number;
    unread_threads: number;
  };
};

type Thread = {
  id: number;
  telegram_id: number;
  name: string;
  username: string;
  unread: number;
  last_message: string;
  last_at: string;
};

type ThreadMessage = {
  id: number;
  direction: 'USER' | 'ADMIN' | 'SYSTEM';
  text: string;
  caption: string;
  content_type: string;
  created_at: string;
};

type BotAdmin = { id: number; telegram_id: number; name: string; is_superadmin: boolean };
type SiteAdmin = { id: number; username: string; role: string; role_display: string };

const BUTTON_COLORS: { value: string; label: string; circle: string }[] = [
  { value: 'green', label: 'Yashil', circle: '🟢' },
  { value: 'blue', label: "Ko'k", circle: '🔵' },
  { value: 'red', label: 'Qizil', circle: '🔴' },
  { value: 'yellow', label: 'Sariq', circle: '🟡' },
  { value: 'purple', label: 'Binafsha', circle: '🟣' },
  { value: 'orange', label: "To'q sariq", circle: '🟠' },
  { value: 'none', label: 'Rangsiz', circle: '⚪' },
];

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const label = 'text-[11px] font-bold uppercase tracking-wide text-slate-500';
const input = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-red-400 focus:bg-white focus:outline-none';
const primaryBtn = 'inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-50';
const softBtn = 'inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50';

const formatDate = (value?: string | null) => {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
};

export const SuperadminTelegramBot: React.FC = () => {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [notifyTelegram, setNotifyTelegram] = useState(true);
  const [savingMaintenance, setSavingMaintenance] = useState(false);

  const [broadcastTarget, setBroadcastTarget] = useState('site');
  const [broadcastText, setBroadcastText] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeThread, setActiveThread] = useState<{ thread: Thread; messages: ThreadMessage[] } | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [botAdmins, setBotAdmins] = useState<BotAdmin[]>([]);
  const [siteAdmins, setSiteAdmins] = useState<SiteAdmin[]>([]);
  const [newBotAdmin, setNewBotAdmin] = useState('');
  const [newSiteAdmin, setNewSiteAdmin] = useState('');

  const [tokenInput, setTokenInput] = useState('');
  const [superadminIdsInput, setSuperadminIdsInput] = useState('');
  const [savingToken, setSavingToken] = useState(false);

  const [mainChannel, setMainChannel] = useState('');
  const [requiredChannel, setRequiredChannel] = useState('');
  const [requiredInvite, setRequiredInvite] = useState('');

  const [emojiName, setEmojiName] = useState('');
  const [emojiId, setEmojiId] = useState('');
  const [emojiFallback, setEmojiFallback] = useState('⭐');

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 4000);
  };

  const loadStatus = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/telegram/status/');
      setStatus(data);
      setError('');
    } catch {
      setError("Bot holatini yuklab bo'lmadi. Server bilan aloqa yo'q.");
    }
  }, []);

  const loadThreads = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/telegram/support/threads/');
      setThreads(Array.isArray(data) ? data : []);
    } catch {
      /* ignore */
    }
  }, []);

  const loadAdmins = useCallback(async () => {
    try {
      const [botRes, siteRes] = await Promise.all([
        apiClient.get('/telegram/admins/bot/'),
        apiClient.get('/telegram/admins/site/'),
      ]);
      setBotAdmins(Array.isArray(botRes.data) ? botRes.data : []);
      setSiteAdmins(Array.isArray(siteRes.data) ? siteRes.data : []);
    } catch {
      /* ignore */
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadStatus(), loadThreads(), loadAdmins()]);
    setLoading(false);
  }, [loadStatus, loadThreads, loadAdmins]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadThreads();
      void loadStatus();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [loadThreads, loadStatus]);

  const toggleMaintenance = async (enabled: boolean) => {
    setSavingMaintenance(true);
    try {
      const { data } = await apiClient.post('/telegram/maintenance/', {
        enabled,
        notify_telegram: notifyTelegram,
      });
      const delivery = data?.delivery;
      flash(
        `${enabled ? 'Texnik xizmat yoqildi' : 'Texnik xizmat o‘chirildi'}. Sayt o‘zgarmadi — faqat banner va xabarlar.` +
        (delivery?.telegram ? ' Telegramga xabar yuborishga qo‘yildi.' : '')
      );
      await loadStatus();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Amalni bajarib bolmadi.');
    } finally {
      setSavingMaintenance(false);
    }
  };

  const sendBroadcast = async () => {
    if (!broadcastText.trim()) return;
    setSendingBroadcast(true);
    try {
      const { data } = await apiClient.post('/telegram/broadcast/', {
        target: broadcastTarget,
        text: broadcastText.trim(),
      });
      flash(`Xabar yuborishga qo‘yildi.${data?.site ? ' Saytda ham ko‘rsatiladi.' : ''} Telegram fonda yuboriladi.`);
      setBroadcastText('');
      await loadStatus();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Xabar yuborilmadi.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const openThread = async (thread: Thread) => {
    try {
      const { data } = await apiClient.get(`/telegram/support/threads/${thread.id}/`);
      setActiveThread({ thread: data, messages: data.messages || [] });
      setReplyText('');
      void loadThreads();
    } catch {
      setError('Suhbatni yuklab bolmadi.');
    }
  };

  const sendReply = async () => {
    if (!activeThread || !replyText.trim()) return;
    setSendingReply(true);
    try {
      await apiClient.post(`/telegram/support/threads/${activeThread.thread.id}/`, {
        text: replyText.trim(),
      });
      setReplyText('');
      await openThread(activeThread.thread);
      flash('Javob foydalanuvchiga yuborildi.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Javob yuborilmadi.');
    } finally {
      setSendingReply(false);
    }
  };

  const saveToken = async () => {
    setSavingToken(true);
    try {
      const payload: Record<string, unknown> = { superadmin_ids: superadminIdsInput };
      if (tokenInput.trim()) payload.token = tokenInput.trim();
      const { data } = await apiClient.post('/telegram/token/', payload);
      setTokenInput('');
      setSuperadminIdsInput((data.superadmin_ids || []).join(', '));
      await loadStatus();
      flash(`Saqlandi${data.bot_username ? `: @${data.bot_username}` : ''}.`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Saqlanmadi.');
    } finally {
      setSavingToken(false);
    }
  };

  const clearToken = async () => {
    setSavingToken(true);
    try {
      await apiClient.post('/telegram/token/', { token: '' });
      setTokenInput('');
      await loadStatus();
      flash("Token o'chirildi.");
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Tokenni o'chirib bo'lmadi.");
    } finally {
      setSavingToken(false);
    }
  };

  const addBotAdmin = async () => {
    if (!newBotAdmin.trim()) return;
    try {
      await apiClient.post('/telegram/admins/bot/', { telegram_id: newBotAdmin.trim() });
      setNewBotAdmin('');
      await loadAdmins();
      flash('Bot admini qoshildi.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Admin qoshilmadi.');
    }
  };

  const removeBotAdmin = async (admin: BotAdmin) => {
    try {
      await apiClient.delete('/telegram/admins/bot/', { data: { id: admin.id } });
      await loadAdmins();
      flash('Admin olib tashlandi.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Adminni olib tashlab bolmadi.');
    }
  };

  const addSiteAdmin = async () => {
    if (!newSiteAdmin.trim()) return;
    try {
      await apiClient.post('/telegram/admins/site/', { username: newSiteAdmin.trim() });
      setNewSiteAdmin('');
      await loadAdmins();
      flash('Sayt admini qoshildi.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Sayt admini qoshilmadi.');
    }
  };

  const removeSiteAdmin = async (admin: SiteAdmin) => {
    try {
      await apiClient.delete('/telegram/admins/site/', { data: { id: admin.id } });
      await loadAdmins();
      flash('Sayt admini olib tashlandi.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Amalni bajarib bolmadi.');
    }
  };

  const setChannel = async (mode: 'main' | 'required') => {
    const channel = mode === 'main' ? mainChannel.trim() : requiredChannel.trim();
    if (!channel) return;
    try {
      await apiClient.post('/telegram/channels/', {
        mode,
        channel,
        invite_url: mode === 'required' ? requiredInvite.trim() : '',
      });
      setMainChannel('');
      setRequiredChannel('');
      setRequiredInvite('');
      await loadStatus();
      flash('Kanal saqlandi.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Kanalni saqlab bolmadi.');
    }
  };

  const removeChannel = async (mode: 'main' | 'required', index?: number) => {
    try {
      await apiClient.delete('/telegram/channels/', { data: { mode, index } });
      await loadStatus();
      flash('Kanal olib tashlandi.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Kanalni olib tashlab bolmadi.');
    }
  };

  const addEmoji = async () => {
    if (!emojiName.trim() || !emojiId.trim()) return;
    try {
      await apiClient.post('/telegram/emoji/', {
        name: emojiName.trim().toLowerCase(),
        id: emojiId.trim(),
        fallback: emojiFallback.trim() || '⭐',
      });
      setEmojiName('');
      setEmojiId('');
      setEmojiFallback('⭐');
      await loadStatus();
      flash('Premium emoji saqlandi.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Emoji saqlanmadi.');
    }
  };

  const removeEmoji = async (name: string) => {
    try {
      await apiClient.delete('/telegram/emoji/', { data: { name } });
      await loadStatus();
    } catch {
      setError('Emoji olib tashlanmadi.');
    }
  };

  const setButtonColor = async (color: string) => {
    try {
      await apiClient.post('/telegram/button-style/', { color });
      await loadStatus();
      flash('Tugma rangi yangilandi.');
    } catch {
      setError('Rangni saqlab bolmadi.');
    }
  };

  if (loading && !status) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Bot paneli yuklanmoqda...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {(error || notice) && (
        <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          <div className="flex items-start justify-between gap-3">
            <span>{error || notice}</span>
            <button onClick={() => { setError(''); setNotice(''); }} className="text-xs underline">yopish</button>
          </div>
        </div>
      )}

      {/* Status */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                Telegram bot
                {status?.configured && status?.online ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    <Wifi className="h-3 w-3" /> Ishlayapti
                  </span>
                ) : status?.configured ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                    <XCircle className="h-3 w-3" /> To'xtagan
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                    <XCircle className="h-3 w-3" /> Token yoq
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500">
                {status?.bot_username ? `@${status.bot_username}` : 'TELEGRAM_BOT_TOKEN ni hosting paneliga qoying'}
              </p>
            </div>
          </div>
          <button className={softBtn} onClick={() => void loadAll()}>
            <RefreshCw className="h-3.5 w-3.5" /> Yangilash
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Bot foydalanuvchilari', value: status?.stats.bot_users ?? 0 },
            { label: 'Bot adminlari', value: status?.stats.bot_admins ?? 0 },
            { label: 'Sayt adminlari', value: status?.stats.site_admins ?? 0 },
            { label: 'Yangi murojaatlar', value: status?.stats.unread_threads ?? 0 },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
              <div className="text-lg font-extrabold text-slate-900">{item.value}</div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{item.label}</div>
            </div>
          ))}
        </div>

        {status?.configured && !status?.online && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            Token o'rnatilgan, lekin bot processi ishlamayapti.
            {status.last_error ? <span className="mt-1 block font-mono text-[11px]">{status.last_error}</span> : null}
            <span className="mt-1 block">Hosting panelida <b>Deploy / Restart</b> qiling va bot logini tekshiring.</span>
          </div>
        )}

        {!status?.configured && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
            Bot ishlashi uchun hosting panelining <b>Environment</b> bo'limiga
            <code className="mx-1 rounded bg-white px-1.5 py-0.5">TELEGRAM_BOT_TOKEN</code>
            qo'shing. Keyin qayta deploy qiling. Birinchi <code className="mx-1 rounded bg-white px-1.5 py-0.5">/start</code>
            yuborgan foydalanuvchi superadmin bo'ladi (yoki <code className="mx-1 rounded bg-white px-1.5 py-0.5">TELEGRAM_SETUP_CODE</code> bilan).
          </div>
        )}
      </div>

      {/* Bot token */}
      <div className={card}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Bot className="h-4 w-4 text-sky-600" /> Bot tokeni
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Hosting paneli env qiymatlarini uzatmasa, token shu yerga yoziladi. Saqlang, keyin
              bot o'zi qayta ishga tushadi (1-2 daqiqa).
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${status?.configured ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
            {status?.configured ? 'Saqlangan' : 'Bo\'sh'}
          </span>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div>
            <div className={label}>Bot tokeni (@BotFather)</div>
            <input
              type="password"
              className={`${input} mt-1`}
              placeholder="123456789:AAH..."
              value={tokenInput}
              onChange={(event) => setTokenInput(event.target.value)}
            />
          </div>
          <div>
            <div className={label}>Superadmin Telegram ID</div>
            <input
              className={`${input} mt-1`}
              placeholder="123456789 (ixtiyoriy, lekin tavsiya)"
              value={superadminIdsInput}
              onChange={(event) => setSuperadminIdsInput(event.target.value)}
            />
          </div>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">
          ID ni @userinfobot dan oling. ID qo‘yilsa, faqat shu raqam bot superadmini bo‘la oladi —
          botni birinchi kim ochsa ham, kimdir boshqa superadmin bo‘lib qolmaydi.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            className={primaryBtn}
            disabled={savingToken || (!tokenInput.trim() && !superadminIdsInput.trim())}
            onClick={() => void saveToken()}
          >
            {savingToken ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Saqlash
          </button>
          {status?.configured && (
            <button className={softBtn} disabled={savingToken} onClick={() => void clearToken()}>
              <Trash2 className="h-3.5 w-3.5" /> Tokenni o'chirish
            </button>
          )}
          {(status?.superadmin_ids || []).map((id) => (
            <span key={id} className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700">
              👑 {id}
            </span>
          ))}
        </div>
      </div>

      {/* Maintenance */}
      <div className={card}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Wrench className="h-4 w-4 text-amber-600" /> Texnik xizmat rejimi
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Yoqilganda saytda banner chiqadi, barcha bot foydalanuvchilari va kanalga xabar boradi.
              O'chirilganda "texnik ishlar hal qilindi" xabari yuboriladi.
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${status?.maintenance.enabled ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
            {status?.maintenance.enabled ? 'YOQILGAN' : "O'CHIRILGAN"}
          </span>
        </div>

        <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-600">
          <input
            type="checkbox"
            checked={notifyTelegram}
            onChange={(event) => setNotifyTelegram(event.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          Telegram kanal va foydalanuvchilarga ham yuborish
        </label>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            className={primaryBtn}
            disabled={savingMaintenance || status?.maintenance.enabled}
            onClick={() => void toggleMaintenance(true)}
          >
            {savingMaintenance ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wrench className="h-3.5 w-3.5" />}
            Texnik xizmatni yoqish
          </button>
          <button
            className={softBtn}
            disabled={savingMaintenance || !status?.maintenance.enabled}
            onClick={() => void toggleMaintenance(false)}
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> O'chirish va xabar berish
          </button>
        </div>

        {status?.maintenance.updated_at && (
          <p className="mt-2 text-[11px] text-slate-400">
            Oxirgi o'zgarish: {formatDate(status.maintenance.updated_at)}
            {status.maintenance.updated_by ? ` (${status.maintenance.updated_by})` : ''}
          </p>
        )}
      </div>

      {/* Broadcast */}
      <div className={card}>
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <Megaphone className="h-4 w-4 text-sky-600" /> Xabar yuborish
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-[180px,1fr]">
          <div>
            <div className={label}>Kimga</div>
            <select className={`${input} mt-1`} value={broadcastTarget} onChange={(event) => setBroadcastTarget(event.target.value)}>
              <option value="site">Saytga (toast)</option>
              <option value="bot">Bot foydalanuvchilariga</option>
              <option value="channel">Telegram kanaliga</option>
              <option value="all">Hammaga</option>
            </select>
          </div>
          <div>
            <div className={label}>Xabar</div>
            <textarea
              className={`${input} mt-1 min-h-[84px]`}
              value={broadcastText}
              onChange={(event) => setBroadcastText(event.target.value)}
              placeholder="Xabar matnini yozing..."
            />
          </div>
        </div>
        <button className={`${primaryBtn} mt-3`} disabled={sendingBroadcast || !broadcastText.trim()} onClick={() => void sendBroadcast()}>
          {sendingBroadcast ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Yuborish
        </button>
      </div>

      {/* Support inbox */}
      <div className={card}>
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <MessageSquare className="h-4 w-4 text-violet-600" /> Murojaatlar
          </h3>
          <button className={softBtn} onClick={() => void loadThreads()}>
            <RefreshCw className="h-3.5 w-3.5" /> Yangilash
          </button>
        </div>
        <div className="mt-3 grid gap-3 lg:grid-cols-[260px,1fr]">
          <div className="max-h-[360px] space-y-2 overflow-y-auto">
            {threads.length === 0 && <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-xs text-slate-400">Hozircha murojaat yo'q.</p>}
            {threads.map((thread) => (
              <button
                key={thread.id}
                onClick={() => void openThread(thread)}
                className={`w-full rounded-xl border px-3 py-2 text-left transition ${activeThread?.thread.id === thread.id ? 'border-violet-300 bg-violet-50' : 'border-slate-100 bg-white hover:bg-slate-50'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-slate-800">{thread.name}</span>
                  {thread.unread > 0 && (
                    <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{thread.unread}</span>
                  )}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-500">{thread.last_message || '[media]'}</div>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
            {!activeThread ? (
              <p className="py-10 text-center text-xs text-slate-400">Suhbatni tanlang.</p>
            ) : (
              <>
                <div className="max-h-[250px] space-y-2 overflow-y-auto pr-1">
                  {activeThread.messages.map((message) => (
                    <div key={message.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-xs ${message.direction === 'ADMIN' ? 'ml-auto bg-emerald-100 text-emerald-900' : 'bg-white text-slate-800 shadow-sm'}`}>
                      <div className="mb-0.5 text-[10px] font-bold uppercase text-slate-400">
                        {message.direction === 'ADMIN' ? 'Admin' : 'Foydalanuvchi'} · {formatDate(message.created_at)}
                      </div>
                      <div className="whitespace-pre-line">{message.text || message.caption || `[${message.content_type}]`}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    className={input}
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                    placeholder="Javob yozing..."
                    onKeyDown={(event) => { if (event.key === 'Enter') void sendReply(); }}
                  />
                  <button className={primaryBtn} disabled={sendingReply || !replyText.trim()} onClick={() => void sendReply()}>
                    {sendingReply ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <p className="mt-1 text-[10px] text-slate-400">Foydalanuvchi rasm/video yuborsa, u Telegramdagi asl xabar bilan birga keladi.</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Admins */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className={card}>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Shield className="h-4 w-4 text-emerald-600" /> Bot adminlari
          </h3>
          <div className="mt-3 flex gap-2">
            <input className={input} placeholder="Telegram ID" value={newBotAdmin} onChange={(event) => setNewBotAdmin(event.target.value)} />
            <button className={primaryBtn} onClick={() => void addBotAdmin()}><UserPlus className="h-3.5 w-3.5" /> Qo'shish</button>
          </div>
          <div className="mt-3 space-y-2">
            {botAdmins.map((admin) => (
              <div key={admin.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-800">{admin.name}</div>
                  <div className="text-[10px] text-slate-400">ID: {admin.telegram_id}</div>
                </div>
                {admin.is_superadmin ? (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600"><Crown className="h-3 w-3" /> Superadmin</span>
                ) : (
                  <button className="rounded-lg p-1.5 text-red-500 hover:bg-red-50" onClick={() => void removeBotAdmin(admin)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Globe className="h-4 w-4 text-sky-600" /> Sayt adminlari
          </h3>
          <div className="mt-3 flex gap-2">
            <input className={input} placeholder="username yoki telefon" value={newSiteAdmin} onChange={(event) => setNewSiteAdmin(event.target.value)} />
            <button className={primaryBtn} onClick={() => void addSiteAdmin()}><Plus className="h-3.5 w-3.5" /> Qo'shish</button>
          </div>
          <div className="mt-3 space-y-2">
            {siteAdmins.map((admin) => (
              <div key={admin.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-800">{admin.username}</div>
                  <div className="text-[10px] text-slate-400">{admin.role_display}</div>
                </div>
                {admin.role === 'ADMIN' ? (
                  <button className="rounded-lg p-1.5 text-red-500 hover:bg-red-50" onClick={() => void removeSiteAdmin(admin)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600"><Crown className="h-3 w-3" /> Superadmin</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Channels */}
      <div className={card}>
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <Megaphone className="h-4 w-4 text-orange-600" /> Kanallar
        </h3>
        <p className="mt-1 text-[11px] text-slate-500">
          <b>/start</b> bosilganda bot avval {status?.required_count ?? 0} ta kanalga obuna so‘radi —
          obuna bo‘lmaguncha asosiy menyu ochilmaydi.
        </p>
        {status?.main_channel_ok === false && (
          <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
            ⚠️ Bot xabar kanalida admin emas — obuna tekshiruvi ishlamaydi. Kanal sozlamalarida botni admin qiling.
          </div>
        )}
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
            <div className={label}>Xabar kanali (e'lonlar shu yerga)</div>
            <p className="mt-1 text-xs text-slate-500">
              {status?.channel.title ? `${status.channel.title} (${status.channel.id})` : 'Ulanmagan'}
            </p>
            <div className="mt-2 flex gap-2">
              <input className={input} placeholder="@kanal yoki -100..." value={mainChannel} onChange={(event) => setMainChannel(event.target.value)} />
              <button className={primaryBtn} onClick={() => void setChannel('main')}>Saqlash</button>
            </div>
            {status?.channel.id && (
              <button className="mt-2 text-[11px] font-bold text-red-500" onClick={() => void removeChannel('main')}>Uzish</button>
            )}
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
            <div className={label}>Majburiy obuna kanallari</div>
            <div className="mt-1 space-y-1">
              {(status?.required_channels || []).map((channel, index) => (
                <div key={`${channel.id}-${index}`} className="flex items-center justify-between rounded-lg bg-white px-2 py-1.5 text-xs">
                  <span className="truncate font-semibold text-slate-700">{channel.title || channel.id}</span>
                  <button className="text-red-500" onClick={() => void removeChannel('required', index)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {(status?.required_channels || []).length === 0 && <p className="text-xs text-slate-400">Qo'shilmagan.</p>}
            </div>
            <div className="mt-2 space-y-2">
              <input className={input} placeholder="@kanal yoki -100..." value={requiredChannel} onChange={(event) => setRequiredChannel(event.target.value)} />
              <input className={input} placeholder="Yopiq kanal uchun invite link (ixtiyoriy)" value={requiredInvite} onChange={(event) => setRequiredInvite(event.target.value)} />
              <button className={primaryBtn} onClick={() => void setChannel('required')}><Plus className="h-3.5 w-3.5" /> Qo'shish</button>
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-400">Bot kanalda admin bo'lishi shart, aks holda kanal tekshirilmaydi.</p>
      </div>

      {/* Premium emoji + button colour */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className={card}>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Sparkles className="h-4 w-4 text-fuchsia-600" /> Premium emoji
          </h3>
          <p className="mt-1 text-[11px] text-slate-500">
            Telegram Premium emojisini bot xabarlarida ishlatish. Emoji ID ni premium emoji yuborib olish mumkin
            (botdagi «Premium emoji» bo'limi avtomatik aniqlaydi).
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <input className={input} placeholder="nom (rocket)" value={emojiName} onChange={(event) => setEmojiName(event.target.value)} />
            <input className={input} placeholder="emoji ID" value={emojiId} onChange={(event) => setEmojiId(event.target.value)} />
            <input className={input} placeholder="oddiy emoji" value={emojiFallback} onChange={(event) => setEmojiFallback(event.target.value)} />
          </div>
          <button className={`${primaryBtn} mt-2`} onClick={() => void addEmoji()}><Plus className="h-3.5 w-3.5" /> Saqlash</button>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(status?.premium_emoji || {}).map(([name, entry]) => (
              <span key={name} className="inline-flex items-center gap-1 rounded-full bg-fuchsia-50 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-700">
                {entry.fallback} {name}
                <button onClick={() => void removeEmoji(name)} className="text-fuchsia-400 hover:text-red-500"><XCircle className="h-3.5 w-3.5" /></button>
              </span>
            ))}
            {Object.keys(status?.premium_emoji || {}).length === 0 && <span className="text-xs text-slate-400">Hozircha qo'shilmagan.</span>}
          </div>
        </div>

        <div className={card}>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Palette className="h-4 w-4 text-rose-600" /> Tugma rangi
          </h3>
          <p className="mt-1 text-[11px] text-slate-500">
            Telegram tugmalarning haqiqiy rangini o'zgartirishga ruxsat bermaydi. Shu sababli rangli doira emoji
            ishlatiladi — bu barcha menyu tugmalarida ko'rinadi.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {BUTTON_COLORS.map((color) => (
              <button
                key={color.value}
                onClick={() => void setButtonColor(color.value)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${status?.button_color === color.value ? 'border-red-400 bg-red-50 text-red-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
              >
                <span>{color.circle}</span> {color.label}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Namuna: <span className="ml-1 font-bold">{BUTTON_COLORS.find((c) => c.value === status?.button_color)?.circle} Murojaatlar</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuperadminTelegramBot;
