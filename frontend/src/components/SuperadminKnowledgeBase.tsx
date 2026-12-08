import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Brain, Link2, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import apiClient from '../api/client';

type Note = {
  id: number;
  title: string;
  slug: string;
  content: string;
  aliases: string[];
  tags: string[];
  source: 'auto' | 'manual';
  ask_count: number;
  linked_titles: string[];
  link_count: number;
  updated_at: string;
};

export const SuperadminKnowledgeBase: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', aliases: '', content: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const { data } = await apiClient.get('/ai/knowledge/', { params: { q, page_size: 200 } });
      const rows: Note[] = data.results || data || [];
      setNotes(rows);
      setSelectedId((prev) => (prev && rows.some((n) => n.id === prev) ? prev : rows[0]?.id ?? null));
    } catch {
      setError('AI xotira qaydlarini yuklab bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (query) void load(query);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [query, load]);

  const selected = useMemo(
    () => notes.find((n) => n.id === selectedId) || null,
    [notes, selectedId],
  );

  const stats = useMemo(() => {
    const totalAsks = notes.reduce((sum, n) => sum + (n.ask_count || 0), 0);
    const pairs = new Set<string>();
    notes.forEach((n) => (n.linked_titles || []).forEach((t) => pairs.add([n.title, t].sort().join(' ↔ '))));
    return { notes: notes.length, links: pairs.size, totalAsks };
  }, [notes]);

  const graph = useMemo(() => {
    const byTitle = new Map(notes.map((n) => [n.title, n]));
    const cx = 400;
    const cy = 175;
    const radiusX = 320;
    const radiusY = 128;
    const positions = new Map<number, { x: number; y: number }>();
    notes.forEach((note, i) => {
      if (notes.length === 1) {
        positions.set(note.id, { x: cx, y: cy });
        return;
      }
      const angle = (i / notes.length) * Math.PI * 2 - Math.PI / 2;
      positions.set(note.id, {
        x: cx + Math.cos(angle) * radiusX,
        y: cy + Math.sin(angle) * radiusY,
      });
    });
    const edges: { from: { x: number; y: number }; to: { x: number; y: number }; key: string }[] = [];
    const seen = new Set<string>();
    notes.forEach((note) => {
      (note.linked_titles || []).forEach((title) => {
        const target = byTitle.get(title);
        if (!target || target.id === note.id) return;
        const key = [note.id, target.id].sort((a, b) => a - b).join('-');
        if (seen.has(key)) return;
        seen.add(key);
        const from = positions.get(note.id)!;
        const to = positions.get(target.id)!;
        edges.push({ from, to, key });
      });
    });
    return { positions, edges };
  }, [notes]);

  const deleteNote = async (note: Note) => {
    if (!window.confirm(`"${note.title}" qaydini o'chirasizmi? Bog'lari ham o'chadi.`)) return;
    try {
      await apiClient.delete(`/ai/knowledge/${note.id}/`);
      await load(query);
    } catch {
      setError('Qaydni o‘chirib bo‘lmadi.');
    }
  };

  const createNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiClient.post('/ai/knowledge/', {
        title: form.title.trim(),
        content: form.content.trim(),
        aliases: form.aliases.split(',').map((s) => s.trim()).filter(Boolean),
        tags: [],
      });
      setForm({ title: '', aliases: '', content: '' });
      setShowForm(false);
      await load(query);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Qayd yaratib bo‘lmadi.');
    } finally {
      setSaving(false);
    }
  };

  const selectByTitle = (title: string) => {
    const target = notes.find((n) => n.title === title);
    if (target) setSelectedId(target.id);
  };

  return (
    <div className="space-y-4">
      {/* stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500"><Brain className="h-4 w-4 text-indigo-600" /> Qaydlar soni</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{stats.notes}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500"><Link2 className="h-4 w-4 text-indigo-600" /> Bog‘lanishlar</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{stats.links}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500">Jami murojaatlar (ishlatilishlar)</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{stats.totalAsks}</p>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-500">
        Bu — AI ning o‘z “ikkinchi miya”si: har bir savol-javobdan qaydlar avtomatik yaratiladi va bog‘lanadi
        (Obsidian grafigidagi kabi), AI javob berishda shu qaydlarga tayanadi. Siz ham qo‘lda qayd qo‘shishingiz mumkin.
      </p>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{error}</p>}

      {/* graph */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-sm">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <p className="text-xs font-extrabold text-white">Bilim grafigi</p>
          <button onClick={() => void load(query)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white" title="Yangilash">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        {notes.length > 0 ? (
          <svg viewBox="0 0 800 350" className="h-auto w-full" role="img" aria-label="AI bilim grafigi">
            {graph.edges.map((edge) => (
              <line key={edge.key} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y} stroke="#6366f1" strokeOpacity="0.45" strokeWidth="1.4" />
            ))}
            {notes.map((note) => {
              const pos = graph.positions.get(note.id) || { x: 400, y: 175 };
              const r = 9 + Math.min(13, Math.sqrt(note.ask_count || 0) * 2.2);
              const active = note.id === selectedId;
              return (
                <g key={note.id} onClick={() => setSelectedId(note.id)} className="cursor-pointer">
                  <circle cx={pos.x} cy={pos.y} r={r} fill={active ? '#22d3ee' : note.source === 'manual' ? '#818cf8' : '#6366f1'} fillOpacity={active ? 0.95 : 0.75} stroke="#0f172a" strokeWidth="1.5" />
                  <text x={pos.x} y={pos.y + r + 13} textAnchor="middle" fontSize="10" fill={active ? '#a5f3fc' : '#cbd5e1'} fontWeight={active ? 700 : 400}>
                    {note.title.length > 24 ? `${note.title.slice(0, 23)}…` : note.title}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : (
          <p className="p-8 text-center text-xs text-slate-400">{loading ? 'Yuklanmoqda…' : 'Hozircha qaydlar yo‘q — AI savollardan o‘zi yaratadi.'}</p>
        )}
      </div>

      {/* toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Qayd qidirish (belgi, mavzu…)…"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow transition hover:bg-indigo-700"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Yopish' : 'Yangi qayd qo‘shish'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createNote} className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Sarlavha (masalan: 3.27 belgisi)" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs" />
          <input value={form.aliases} onChange={(e) => setForm({ ...form, aliases: e.target.value })} placeholder="Sinonimlar (vergul bilan): 3.27, to‘xtash taqiqlangan" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs" />
          <textarea required rows={5} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Qayd mazmuni…" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs" />
          <button disabled={saving} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50">
            {saving ? 'Saqlanmoqda…' : 'Qaydni saqlash'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* list */}
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          {notes.map((note) => (
            <button key={note.id} onClick={() => setSelectedId(note.id)} className={`w-full p-3.5 text-left transition hover:bg-slate-50 ${note.id === selectedId ? 'border-l-4 border-indigo-600 bg-indigo-50/60' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-slate-800">{note.title}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold ${note.source === 'manual' ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {note.source === 'manual' ? 'Qo‘lda' : 'AI'}
                </span>
              </div>
              <p className="mt-1 text-[10px] font-semibold text-slate-400">{note.ask_count} marta ishlatilgan · {note.link_count} bog‘lanish</p>
            </button>
          ))}
          {!loading && notes.length === 0 && <p className="p-6 text-center text-xs text-slate-400">Qayd topilmadi.</p>}
        </div>

        {/* detail */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
          {selected ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-extrabold text-slate-900">{selected.title}</h3>
                <button onClick={() => void deleteNote(selected)} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-100">
                  <Trash2 className="h-3.5 w-3.5" /> O‘chirish
                </button>
              </div>
              <p className="text-[11px] font-semibold text-slate-400">
                Manba: {selected.source === 'manual' ? 'Qo‘lda qo‘shilgan' : 'AI avtomatik yaratgan'} · {selected.ask_count} marta ishlatilgan · {new Date(selected.updated_at).toLocaleString()}
              </p>
              {(selected.aliases?.length > 0 || selected.tags?.length > 0) && (
                <div className="flex flex-wrap gap-1.5">
                  {(selected.aliases || []).map((a) => (
                    <span key={a} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{a}</span>
                  ))}
                  {(selected.tags || []).map((t) => (
                    <span key={t} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">#{t}</span>
                  ))}
                </div>
              )}
              <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3.5 font-sans text-xs leading-relaxed text-slate-700">{selected.content || 'Mazmun yo‘q.'}</pre>
              {(selected.linked_titles || []).length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-slate-700"><Link2 className="h-3.5 w-3.5 text-indigo-600" /> Bog‘liq qaydlar</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.linked_titles.map((title) => (
                      <button key={title} type="button" onClick={() => selectByTitle(title)} className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-100">
                        [[{title}]]
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="p-6 text-center text-xs text-slate-400">{loading ? 'Yuklanmoqda…' : 'Chapdan qaydni tanlang.'}</p>
          )}
        </div>
      </div>
    </div>
  );
};
