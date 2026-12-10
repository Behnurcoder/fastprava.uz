import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Play, CheckCircle2, Clock, X } from 'lucide-react';
import { MediaPlayer } from '../components/MediaPlayer';
import { getImageSource } from '../utils/video';

export const LessonsPage: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [lessons, setLessons] = useState<any[]>([]);
  const [activeLesson, setActiveLesson] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLessons();
  }, []);

  const fetchLessons = () => {
    apiClient.get('/materials/lessons/')
      .then(res => setLessons(res.data.results || res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const markCompleted = async (lessonId: number) => {
    try {
      await apiClient.post(`/materials/lessons/${lessonId}/update_progress/`, {
        watched_seconds: 600,
        is_completed: true,
      });
      fetchLessons();
      if (activeLesson && activeLesson.id === lessonId) {
        setActiveLesson({
          ...activeLesson,
          user_progress: { is_completed: true, watched_seconds: 600 }
        });
      }
    } catch {
      // error
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.lessons_title}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {t.lessons_subtitle}
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{t.lessons_loading}</div>
      ) : lessons.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          Hozircha darsliklar qo'shilmagan.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {lessons.map((lesson) => {
            const isCompleted = lesson.user_progress?.is_completed;
            return (
              <div
                key={lesson.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 bg-slate-900 flex items-center justify-center group cursor-pointer"
                       onClick={() => setActiveLesson(lesson)}>
                    <img loading="lazy" decoding="async"
                      src={getImageSource(lesson) || "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=600&auto=format&fit=crop&q=80"}
                      alt={language === 'ru' ? lesson.title_ru : language === 'en' ? lesson.title_en : lesson.title_uz}
                      className="w-full h-full object-cover opacity-75 group-hover:opacity-90 transition"
                    />
                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-brand-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                        <Play className="w-5 h-5 ml-0.5" />
                      </div>
                    </div>
                    {isCompleted && (
                      <span className="absolute top-3 right-3 px-2.5 py-1 bg-emerald-600 text-white rounded-full text-[10px] font-bold flex items-center space-x-1 shadow">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{t.lesson_completed}</span>
                      </span>
                    )}
                  </div>

                  <div className="p-5 space-y-2">
                    <span className="text-[10px] font-bold text-brand-600 uppercase tracking-wider block">
                      {lesson.category}
                    </span>
                    <h3 className="font-bold text-sm text-slate-900 line-clamp-2">
                      {language === 'ru' ? lesson.title_ru : language === 'en' ? lesson.title_en : lesson.title_uz}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {language === 'ru' ? lesson.description_ru : language === 'en' ? lesson.description_en : lesson.description_uz}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0 flex items-center justify-between text-xs border-t border-slate-100 mt-2">
                  <div className="flex items-center space-x-1.5 text-slate-400">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{lesson.duration_minutes} daqiqa</span>
                  </div>
                  <button
                    onClick={() => setActiveLesson(lesson)}
                    className="font-bold text-brand-600 hover:text-brand-700 text-xs"
                  >
                    {t.lesson_watch}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Modal Player */}
      {activeLesson && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl space-y-4">
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
              <div>
                <span className="text-[10px] text-blue-300 font-bold uppercase">{activeLesson.category}</span>
                 <h3 className="font-bold text-sm text-white">{language === 'ru' ? activeLesson.title_ru : language === 'en' ? activeLesson.title_en : activeLesson.title_uz}</h3>
              </div>
              <button
                onClick={() => setActiveLesson(null)}
                className="p-2 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-2">
              <div className="aspect-video bg-black rounded-2xl overflow-hidden shadow-inner flex items-center justify-center">
                {activeLesson.video_file || activeLesson.video_url ? (
                  <MediaPlayer
                    videoFile={activeLesson.video_file}
                    videoUrl={activeLesson.video_url}
                    title={language === 'ru' ? activeLesson.title_ru : language === 'en' ? activeLesson.title_en : activeLesson.title_uz}
                    unavailableText={t.video_unavailable}
                  />
                ) : (
                  <p className="text-slate-400 text-xs">{t.video_unavailable}</p>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-4 leading-relaxed">
                 {language === 'ru' ? activeLesson.description_ru : language === 'en' ? activeLesson.description_en : activeLesson.description_uz}
              </p>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
              <span className="text-xs text-slate-500 flex items-center space-x-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{activeLesson.duration_minutes} daqiqa</span>
              </span>

              <button
                onClick={() => markCompleted(activeLesson.id)}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition flex items-center space-x-1.5 ${
                  activeLesson.user_progress?.is_completed
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                  <span>{activeLesson.user_progress?.is_completed ? t.lesson_done : t.lesson_finished}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
