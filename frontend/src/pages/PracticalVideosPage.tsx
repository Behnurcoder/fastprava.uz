import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { Play, Clock, X } from 'lucide-react';
import { MediaPlayer } from '../components/MediaPlayer';
import { getImageSource } from '../utils/video';

export const PracticalVideosPage: React.FC = () => {
  const { t, language } = useLanguage();
  const [videos, setVideos] = useState<any[]>([]);
  const [activeVideo, setActiveVideo] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/materials/practical-videos/')
      .then(res => setVideos(res.data.results || res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.practical_title}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {t.practical_subtitle}
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{t.practical_loading}</div>
      ) : videos.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          {t.no_videos}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((vid) => (
            <div
              key={vid.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div
                  className="relative h-44 bg-slate-900 flex items-center justify-center group cursor-pointer"
                  onClick={() => setActiveVideo(vid)}
                >
                  <img loading="lazy" decoding="async"
                    src={getImageSource(vid) || "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=600&auto=format&fit=crop&q=80"}
                    alt={language === 'ru' ? vid.title_ru : language === 'en' ? vid.title_en : vid.title_uz}
                    className="w-full h-full object-cover opacity-80 group-hover:opacity-90 transition"
                  />
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-amber-500/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                      <Play className="w-5 h-5 ml-0.5" />
                    </div>
                  </div>
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 bg-black/60 backdrop-blur-md text-white rounded-full text-[10px] font-bold">
                    {vid.license_category} Toifasi
                  </span>
                </div>

                <div className="p-5 space-y-2">
                  <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">
                    {vid.category}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 line-clamp-2">
                    {language === 'ru' ? vid.title_ru : language === 'en' ? vid.title_en : vid.title_uz}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {vid.description}
                  </p>
                </div>
              </div>

              <div className="p-5 pt-0 flex items-center justify-between text-xs border-t border-slate-100 mt-2">
                <span className="flex items-center space-x-1.5 text-slate-400">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{vid.duration_minutes} daqiqa</span>
                </span>
                <button
                  onClick={() => setActiveVideo(vid)}
                  className="font-bold text-brand-600 hover:text-brand-700 text-xs"
                >
                  {t.watch_video}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Video Playback Modal */}
      {activeVideo && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl space-y-4">
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <span className="text-[10px] text-amber-400 font-bold uppercase">{activeVideo.category}</span>
                <h3 className="font-bold text-sm text-white">{language === 'ru' ? activeVideo.title_ru : language === 'en' ? activeVideo.title_en : activeVideo.title_uz}</h3>
              </div>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-2 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-2">
              <div className="aspect-video bg-black rounded-2xl overflow-hidden shadow-inner flex items-center justify-center">
                <MediaPlayer
                  videoFile={activeVideo.video_file}
                  videoUrl={activeVideo.video_url}
                  title={language === 'ru' ? activeVideo.title_ru : language === 'en' ? activeVideo.title_en : activeVideo.title_uz}
                  unavailableText={t.video_unavailable}
                />
              </div>
              <p className="text-xs text-slate-600 mt-4 leading-relaxed">
                {activeVideo.description}
              </p>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setActiveVideo(null)}
                className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
