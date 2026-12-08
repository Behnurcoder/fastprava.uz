import React, { useEffect, useState } from 'react';
import { Bot, Download, Eye, EyeOff, KeyRound, Save } from 'lucide-react';
import apiClient from '../api/client';
import { useSiteSettings } from '../context/SiteSettingsContext';

export const SuperadminFeatureControls: React.FC = () => {
  const { siteSettings, setSiteSettingsData } = useSiteSettings();
  const [aiEnabled, setAiEnabled] = useState(true);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [modelName, setModelName] = useState('gemini-3.8-flash');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient.get('/ai/settings/')
      .then(({ data }) => {
        setAiEnabled(Boolean(data.is_enabled));
        setHasApiKey(Boolean(data.has_api_key));
        setModelName(data.model_name || 'gemini-3.8-flash');
      })
      .catch(() => setError('AI sozlamalarini yuklab bo‘lmadi.'))
      .finally(() => setLoading(false));
  }, []);

  const toggleApk = async () => {
    const next = siteSettings.android_apk_enabled === false;
    setSaving(true);
    setError('');
    try {
      const { data } = await apiClient.patch('/system/site-settings/', { android_apk_enabled: next });
      setSiteSettingsData(data);
      setNotice(next ? 'APK yuklab olish yoqildi.' : 'APK yuklab olish o‘chirildi.');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'APK holatini saqlab bo‘lmadi.');
    } finally {
      setSaving(false);
    }
  };

  const toggleAI = async () => {
    const next = !aiEnabled;
    setSaving(true);
    setError('');
    try {
      const { data } = await apiClient.put('/ai/settings/', { is_enabled: next });
      setAiEnabled(Boolean(data.is_enabled));
      setSiteSettingsData({ ai_enabled: Boolean(data.is_enabled) });
      setNotice(next ? 'AI yoqildi va foydalanuvchilarga ko‘rinadi.' : 'AI o‘chirildi va menyulardan yashirildi.');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'AI holatini o‘zgartirib bo‘lmadi.');
    } finally {
      setSaving(false);
    }
  };

  const saveAIConfig = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload: Record<string, string | boolean> = { is_enabled: aiEnabled, model_name: modelName.trim() };
      if (apiKey.trim()) payload.api_key = apiKey.trim();
      const { data } = await apiClient.put('/ai/settings/', payload);
      setAiEnabled(Boolean(data.is_enabled));
      setSiteSettingsData({ ai_enabled: Boolean(data.is_enabled) });
      setHasApiKey(Boolean(data.has_api_key));
      setApiKey('');
      setNotice('AI sozlamalari saqlandi.');
    } catch (err: any) {
      setError(err.response?.data?.detail || err.response?.data?.api_key?.[0] || 'AI sozlamalarini saqlab bo‘lmadi.');
    } finally {
      setSaving(false);
    }
  };

  const enabled = siteSettings.android_apk_enabled !== false;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><Download className="h-5 w-5" /></span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Android APK yuklab olish</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">O‘chirilganda bosh sahifadagi yuklash bloki yashiriladi, APK havolasi va ilova yangilash yuklab olishi yopiladi.</p>
            </div>
          </div>
          <button type="button" role="switch" aria-checked={enabled} disabled={saving} onClick={toggleApk} className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-50 ${enabled ? 'bg-emerald-500' : 'bg-slate-300'}`}>
            <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[10px] font-bold text-slate-500">{enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}{enabled ? 'Hozir ko‘rinadi va yuklab olinadi' : 'Hozir yashirilgan va yuklab olinmaydi'}</p>
      </section>

      <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700"><Bot className="h-5 w-5" /></span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">AI yordamchi</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Yoqilganda foydalanuvchilarga ko‘rinadi. O‘chirilganda menyu, boshqaruv paneli va API’dan yashiriladi.</p>
            </div>
          </div>
          <button type="button" role="switch" aria-checked={aiEnabled} disabled={saving || loading} onClick={toggleAI} className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-50 ${aiEnabled ? 'bg-indigo-600' : 'bg-slate-300'}`}>
            <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${aiEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
        <form onSubmit={saveAIConfig} className="mt-4 space-y-3 border-t border-indigo-100 pt-3">
          <label className="block text-[11px] font-bold text-slate-700">Gemini model nomi
            <input required value={modelName} onChange={(event) => setModelName(event.target.value)} placeholder="gemini-3.8-flash" className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
          </label>
          <label className="block text-[11px] font-bold text-slate-700"><span className="inline-flex items-center gap-1"><KeyRound className="h-3 w-3" /> Gemini API kaliti</span>
            <input type="password" autoComplete="new-password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={hasApiKey ? 'Kalit saqlangan — almashtirish uchun yangisini kiriting' : 'API kalitini kiriting'} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs" />
          </label>
          <div className="flex items-center justify-between gap-3">
            <span className={`text-[10px] font-bold ${hasApiKey ? 'text-emerald-700' : 'text-amber-700'}`}>{hasApiKey ? 'API kaliti sozlangan' : 'API kaliti kiritilmagan'}</span>
            <button disabled={saving || loading} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"><Save className="h-3.5 w-3.5" />Saqlash</button>
          </div>
        </form>
      </section>
      {(error || notice) && <p role={error ? 'alert' : 'status'} className={`lg:col-span-2 text-xs font-semibold ${error ? 'text-red-600' : 'text-emerald-700'}`}>{error || notice}</p>}
    </div>
  );
};
