import React, { useEffect, useRef, useState } from 'react';
import apiClient, { API_BASE_URL } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { Search, Shield, X } from 'lucide-react';

export const RoadSignsPage: React.FC = () => {
  const { t, language } = useLanguage();
  const tx = (uz: string, ru: string, en: string) => language === 'ru' ? ru : language === 'en' ? en : uz;
  const [signs, setSigns] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [activeSign, setActiveSign] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const signsCountRef = useRef(0);
  const skipFilterResetRef = useRef(false);

  const categories = [
    { code: 'ALL', name: t.all_categories },
    { code: 'WARNING', name: tx('Ogohlantiruvchi', 'Предупреждающие', 'Warning') },
    { code: 'PRIORITY', name: tx('Imtiyoz', 'Знаки приоритета', 'Priority') },
    { code: 'PROHIBITORY', name: tx('Taqiqlovchi', 'Запрещающие', 'Prohibitory') },
    { code: 'MANDATORY', name: tx('Buyuruvchi', 'Предписывающие', 'Mandatory') },
    { code: 'INFORMATION', name: tx('Axborot-ishora', 'Информационные', 'Information') },
    { code: 'SERVICE', name: tx('Servis', 'Сервисные', 'Service') },
    { code: 'ADDITIONAL', name: tx("Qo'shimcha", 'Дополнительные', 'Additional') },
  ];

  // API must be on the SAME domain the user is visiting (fastprava.uz,
  // itc-host, localhost, etc.). A hard-coded domain shows a different
  // database's road signs and hides newly added ones.
  const SIGN_API_BASE = API_BASE_URL;

  const loadSigns = () => {
    setLoading(true);
    setFetchError('');
    // Cache-busting param: CDN/browser must not serve an old catalogue.
    apiClient.get(`${SIGN_API_BASE}/materials/road-signs/?t=${Date.now()}`)
      .then(res => {
        const list = res.data.results || res.data || [];
        // If new signs arrived, clear any stale category/search filter so the
        // new ones can never be hidden by an old filter.
        if (list.length > signsCountRef.current && !skipFilterResetRef.current) {
          setSelectedCategory('ALL');
          setSearch('');
        }
        skipFilterResetRef.current = false;
        signsCountRef.current = list.length;
        setSigns(list);
      })
      .catch((error) => {
        setFetchError(error?.response?.status
          ? `HTTP ${error.response.status}: ${JSON.stringify(error.response.data || '')}`
          : (error?.message || 'Tarmoq xatolik'));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSigns();
    const onFocus = () => loadSigns();
    // Admin panel writes this key after saving a sign, so other tabs update
    // immediately. The timer also covers stale CDN/browser caches.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'fastprava_signs_updated') return;
      try {
        const payload = JSON.parse(event.newValue || '{}');
        if (payload.category) setSelectedCategory(payload.category);
        setSearch('');
      } catch {
        setSelectedCategory('ALL');
        setSearch('');
      }
      skipFilterResetRef.current = true;
      loadSigns();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('storage', onStorage);
    const timer = window.setInterval(loadSigns, 20000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('storage', onStorage);
      window.clearInterval(timer);
    };
  }, []);

  // Media URLs may come back as http:// from the reverse proxy. On an https
  // page the browser blocks those images as mixed content.
  const httpsUrl = (url?: string | null) => url ? url.replace(/^http:\/\//i, 'https://') : '';

  const compareSignNumbers = (aNum: string, bNum: string) => {
    const parse = (s: string) =>
      (s || '')
        .trim()
        .replace(/\.$/, '')
        .split('.')
        .map((part) => {
          const match = part.match(/^(\d+)(.*)$/);
          if (match) return { num: parseInt(match[1], 10), suffix: match[2] || '' };
          return { num: Number.MAX_SAFE_INTEGER, suffix: part };
        });

    const pa = parse(aNum);
    const pb = parse(bNum);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const va = pa[i] ?? { num: -1, suffix: '' };
      const vb = pb[i] ?? { num: -1, suffix: '' };
      if (va.num !== vb.num) return va.num - vb.num;
      if (va.suffix !== vb.suffix) return va.suffix.localeCompare(vb.suffix);
    }
    return 0;
  };

  const filteredSigns = signs
    .filter((s) => {
      const matchesCategory = selectedCategory === 'ALL' || s.category === selectedCategory;
      const signName = language === 'ru' ? (s.name_ru || s.name_uz) : language === 'en' ? (s.name_en || s.name_uz) : s.name_uz;
      const matchesSearch = signName.toLowerCase().includes(search.toLowerCase()) ||
                            s.sign_number.toLowerCase().includes(search.toLowerCase());
      return matchesCategory && matchesSearch;
    })
    .sort((a, b) => compareSignNumbers(a.sign_number, b.sign_number));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-extrabold text-slate-900">{tx("Yo'l Belgilari Katalogi", 'Каталог дорожных знаков', 'Road Sign Catalogue')}</h1>
        <div className="flex flex-wrap items-center gap-3 mt-1">
          <p className="text-xs text-slate-500">{t.signs_subtitle}</p>
          <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold">
            {tx(`Jami ${signs.length} ta belgi`, `Всего знаков: ${signs.length}`, `${signs.length} signs`)}
          </span>
          <button
            onClick={loadSigns}
            className="px-2 py-0.5 rounded-full border border-slate-200 text-[11px] font-bold text-slate-500 hover:bg-slate-50"
          >
            {tx('Yangilash', 'Обновить', 'Refresh')}
          </button>
        </div>
      </div>

      {/* Search & Categories Bar */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        {/* Category Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-2">
          {categories.map((c) => (
            <button
              key={c.code}
              onClick={() => setSelectedCategory(c.code)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition ${
                selectedCategory === c.code
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <input
            type="text"
            placeholder={t.search_placeholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-sm"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Grid of Signs */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{tx('Belgilar yuklanmoqda...', 'Загрузка знаков...', 'Loading signs...')}</div>
      ) : filteredSigns.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <p>{tx("Qidiruv bo'yicha yo'l belgilari topilmadi.", 'По вашему запросу дорожные знаки не найдены.', 'No road signs found for your search.')}</p>
          {fetchError && (
            <p className="mt-2 text-red-600 font-bold break-all">
              {tx('Yuklash xatoliki', 'Ошибка загрузки', 'Load error')}: {fetchError}
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {filteredSigns.map((sign) => (
            <div
              key={sign.id}
              onClick={() => setActiveSign(sign)}
              className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col items-center justify-between hover:shadow-md hover:border-brand-500 transition cursor-pointer text-center space-y-3 group"
            >
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700">
                {sign.sign_number}
              </span>

              <div className="w-20 h-20 flex items-center justify-center p-1">
                {sign.sign_image || sign.image_url ? (
                  <img loading="lazy" decoding="async"
                    src={httpsUrl(sign.sign_image || sign.image_url)}
                    alt={sign.name_uz}
                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition"
                  />
                ) : (
                  <Shield className="w-12 h-12 text-slate-300" />
                )}
              </div>

              <p className="text-xs font-bold text-slate-800 line-clamp-2 leading-snug">
                  {language === 'ru' ? sign.name_ru : language === 'en' ? sign.name_en : sign.name_uz}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Sign Detail Modal */}
      {activeSign && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-6 relative">
            <button
              onClick={() => setActiveSign(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-4 border-b border-slate-100 pb-4">
              <div className="w-20 h-20 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-center p-2 flex-shrink-0">
                <img loading="lazy" decoding="async"
                  src={httpsUrl(activeSign.sign_image || activeSign.image_url)}
                   alt={language === 'ru' ? activeSign.name_ru : language === 'en' ? activeSign.name_en : activeSign.name_uz}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-brand-50 text-brand-700">
                  {tx('Belgi', 'Знак', 'Sign')} {activeSign.sign_number}
                </span>
                <h3 className="font-extrabold text-base text-slate-900 mt-1">
                   {language === 'ru' ? activeSign.name_ru : language === 'en' ? activeSign.name_en : activeSign.name_uz}
                </h3>
                <span className="text-xs text-slate-400 block mt-0.5">
                  {activeSign.category_display || activeSign.category}
                </span>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-bold text-slate-900 uppercase text-[10px] tracking-wider mb-1">
                  {t.sign_purpose}
                </h4>
                <p className="p-3 bg-slate-50 rounded-xl text-slate-700 leading-relaxed border border-slate-100">
                   {(language === 'ru' ? activeSign.purpose_ru : language === 'en' ? activeSign.purpose_en : activeSign.purpose_uz) || (language === 'ru' ? 'Регулирует транспортный поток в соответствии с правилами.' : language === 'en' ? 'Regulates traffic flow according to the rules.' : "Qoidaga asosan transport oqimini tartibga soladi.")}
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 uppercase text-[10px] tracking-wider mb-1">
                  {t.sign_description}
                </h4>
                <p className="p-3 bg-slate-50 rounded-xl text-slate-600 leading-relaxed border border-slate-100">
                   {(language === 'ru' ? activeSign.description_ru : language === 'en' ? activeSign.description_en : activeSign.description_uz) || (language === 'ru' ? 'Устанавливается в местах, предусмотренных правилами дорожного движения.' : language === 'en' ? 'Installed in areas specified by traffic rules.' : "Yo'l harakati qoidalarida belgilangan hududlarda o'rnatiladi.")}
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveSign(null)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
