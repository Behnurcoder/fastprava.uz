import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Trash2, X } from 'lucide-react';
import apiClient from '../api/client';

type Plan = {
  id: number;
  code: string;
  title_uz: string;
  title_ru: string | null;
  title_en: string | null;
  description_uz: string | null;
  description_ru: string | null;
  description_en: string | null;
  price: string | number;
  duration_days: number;
  daily_test_limit: number;
  daily_ai_limit: number;
  full_video_access: boolean;
  audio_guides: boolean;
  detailed_statistics: boolean;
  features_list: string[];
  is_active: boolean;
};

type PlanForm = Omit<Plan, 'id' | 'features_list'> & { featuresText: string };

const EMPTY_FORM: PlanForm = {
  code: 'FREE',
  title_uz: '',
  title_ru: '',
  title_en: '',
  description_uz: '',
  description_ru: '',
  description_en: '',
  price: 0,
  duration_days: 30,
  daily_test_limit: 3,
  daily_ai_limit: 5,
  full_video_access: false,
  audio_guides: false,
  detailed_statistics: false,
  is_active: true,
  featuresText: '',
};

export const SuperadminTariffsManager: React.FC = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await apiClient.get('/subscriptions/plans/');
      setPlans(data.results || data || []);
    } catch {
      setError('Tariflarni yuklab bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startEdit = (plan: Plan) => {
    setEditingId(plan.id);
    setForm({
      code: plan.code,
      title_uz: plan.title_uz || '',
      title_ru: plan.title_ru || '',
      title_en: plan.title_en || '',
      description_uz: plan.description_uz || '',
      description_ru: plan.description_ru || '',
      description_en: plan.description_en || '',
      price: Number(plan.price) || 0,
      duration_days: plan.duration_days,
      daily_test_limit: plan.daily_test_limit,
      daily_ai_limit: plan.daily_ai_limit,
      full_video_access: Boolean(plan.full_video_access),
      audio_guides: Boolean(plan.audio_guides),
      detailed_statistics: Boolean(plan.detailed_statistics),
      is_active: Boolean(plan.is_active),
      featuresText: Array.isArray(plan.features_list) ? plan.features_list.join('\n') : '',
    });
    setNotice('');
    setError('');
  };

  const startCreate = () => {
    setEditingId('new');
    setForm(EMPTY_FORM);
    setNotice('');
    setError('');
  };

  const buildPayload = () => ({
    title_uz: form.title_uz.trim(),
    title_ru: form.title_ru?.trim() || null,
    title_en: form.title_en?.trim() || null,
    description_uz: form.description_uz?.trim() || null,
    description_ru: form.description_ru?.trim() || null,
    description_en: form.description_en?.trim() || null,
    price: Number(form.price),
    duration_days: Number(form.duration_days),
    daily_test_limit: Number(form.daily_test_limit),
    daily_ai_limit: Number(form.daily_ai_limit),
    full_video_access: form.full_video_access,
    audio_guides: form.audio_guides,
    detailed_statistics: form.detailed_statistics,
    is_active: form.is_active,
    features_list: form.featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (editingId === 'new') {
        await apiClient.post('/subscriptions/plans/', { code: form.code, ...buildPayload() });
        setNotice('Yangi tarif yaratildi.');
      } else if (editingId) {
        const { code: _code, ...payload } = { code: form.code, ...buildPayload() };
        await apiClient.patch(`/subscriptions/plans/${editingId}/`, payload);
        setNotice('Tarif o‘zgartirildi.');
      }
      setEditingId(null);
      await load();
    } catch (err: any) {
      const data = err.response?.data;
      setError(
        typeof data === 'string'
          ? data
          : Object.entries(data || {})
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
              .join(' ') || 'Saqlashda xatolik yuz berdi.',
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (plan: Plan) => {
    try {
      await apiClient.patch(`/subscriptions/plans/${plan.id}/`, { is_active: !plan.is_active });
      await load();
    } catch {
      setError('Tarif holatini o‘zgartirib bo‘lmadi.');
    }
  };

  const removePlan = async (plan: Plan) => {
    if (!window.confirm(`"${plan.title_uz}" tarifini o'chirasizmi? Bu tarifga obuna bo'lgan foydalanuvchilar obunasi ham o'chadi.`)) return;
    try {
      await apiClient.delete(`/subscriptions/plans/${plan.id}/`);
      await load();
    } catch {
      setError('Tarifni o‘chirib bo‘lmadi.');
    }
  };

  const inputCls = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs';
  const labelCls = 'mb-1 block text-[11px] font-bold text-slate-700';

  const renderForm = (isNew: boolean) => (
    <form onSubmit={save} className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>Kod</label>
          <select
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            disabled={!isNew}
            className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-400`}
          >
            <option value="FREE">FREE</option>
            <option value="COMFORT">COMFORT</option>
            <option value="COMFORT_PLUS">COMFORT_PLUS</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>Narx (UZS)</label>
          <input type="number" min="0" step="any" required value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Davomiylik (kun)</label>
          <input type="number" min="1" required value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })} className={inputCls} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>Nomi (UZ) *</label>
          <input required value={form.title_uz} onChange={(e) => setForm({ ...form, title_uz: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Nomi (RU)</label>
          <input value={form.title_ru || ''} onChange={(e) => setForm({ ...form, title_ru: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Nomi (EN)</label>
          <input value={form.title_en || ''} onChange={(e) => setForm({ ...form, title_en: e.target.value })} className={inputCls} />
        </div>
      </div>

      <div>
        <label className={labelCls}>Tavsif (UZ)</label>
        <textarea rows={2} value={form.description_uz || ''} onChange={(e) => setForm({ ...form, description_uz: e.target.value })} className={inputCls} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelCls}>Kunlik test limiti</label>
          <input type="number" min="0" required value={form.daily_test_limit} onChange={(e) => setForm({ ...form, daily_test_limit: Number(e.target.value) })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Kunlik AI limiti</label>
          <input type="number" min="0" required value={form.daily_ai_limit} onChange={(e) => setForm({ ...form, daily_ai_limit: Number(e.target.value) })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Qo‘shimcha imkoniyatlar (har qatorga bittadan)</label>
          <input value={form.featuresText} onChange={(e) => setForm({ ...form, featuresText: e.target.value })} placeholder="Barcha video darsliklar" className={inputCls} />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.full_video_access} onChange={(e) => setForm({ ...form, full_video_access: e.target.checked })} /> Barcha video darslar</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.audio_guides} onChange={(e) => setForm({ ...form, audio_guides: e.target.checked })} /> Audio qo‘llanmalar</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.detailed_statistics} onChange={(e) => setForm({ ...form, detailed_statistics: e.target.checked })} /> Batafsil statistika</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Faol (saytda ko‘rinadi)</label>
      </div>

      <div className="flex gap-2">
        <button disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow transition hover:bg-indigo-700 disabled:opacity-50">
          <CheckCircle2 className="h-4 w-4" /> {saving ? 'Saqlanmoqda…' : isNew ? 'Tarif yaratish' : 'O‘zgarishni saqlash'}
        </button>
        <button type="button" onClick={() => setEditingId(null)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50">
          <X className="h-4 w-4" /> Bekor qilish
        </button>
      </div>
    </form>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">Tariflarni boshqarish</h3>
          <p className="text-xs text-slate-500">Narx, muddat, kunlik limitlar va imkoniyatlarni o‘zgartiring — o‘zgarish saytda darhol aks etadi.</p>
        </div>
        <button onClick={startCreate} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow transition hover:bg-indigo-700">
          <Plus className="h-4 w-4" /> Yangi tarif
        </button>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{notice}</p>}

      {editingId === 'new' && renderForm(true)}

      <div className="space-y-3">
        {loading && <p className="py-8 text-center text-xs text-slate-400">Yuklanmoqda…</p>}
        {!loading && plans.length === 0 && <p className="py-8 text-center text-xs text-slate-400">Tariflar yo‘q. Yangi tarif qo‘shing.</p>}
        {plans.map((plan) => (
          <div key={plan.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-slate-900">
                  {plan.title_uz}
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-600">{plan.code}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${plan.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                    {plan.is_active ? 'Faol' : 'O‘chirilgan'}
                  </span>
                </p>
                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                  {Number(plan.price).toLocaleString()} UZS · {plan.duration_days} kun · Kuniga {plan.daily_test_limit} test · {plan.daily_ai_limit} AI
                  {plan.full_video_access ? ' · Barcha videolar' : ''}
                  {plan.audio_guides ? ' · Audio' : ''}
                  {plan.detailed_statistics ? ' · Batafsil statistika' : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button onClick={() => toggleActive(plan)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50">
                  {plan.is_active ? 'O‘chirish (yashirish)' : 'Qaytarish (yoqish)'}
                </button>
                <button onClick={() => startEdit(plan)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-indigo-700">
                  <Pencil className="h-3.5 w-3.5" /> Tahrirlash
                </button>
                {plan.code !== 'FREE' && (
                  <button onClick={() => void removePlan(plan)} title="Tarifni o'chirish" className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            {editingId === plan.id && <div className="mt-4">{renderForm(false)}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};
