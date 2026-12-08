import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Clock, Calendar, BookOpen, Award, CheckCircle2 } from 'lucide-react';

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // If admin, load attendance logs, else load user specific
    apiClient.get('/attendance/logs/')
      .then(res => setLogs(res.data.results || res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const totalMinutes = logs.reduce((acc, curr) => acc + Math.floor(curr.study_duration_seconds / 60), 0);
  const totalLessons = logs.reduce((acc, curr) => acc + (curr.lessons_viewed_count || 0), 0);
  const totalTests = logs.reduce((acc, curr) => acc + (curr.tests_taken_count || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.attendance_title}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {t.attendance_subtitle}
        </p>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-bold uppercase">{t.total_study_time}</span>
            <p className="text-xl font-extrabold text-slate-900">{totalMinutes} {t.minutes}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-bold uppercase">{t.viewed_lessons}</span>
            <p className="text-xl font-extrabold text-slate-900">{totalLessons}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 text-brand-600 flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-slate-400 font-bold uppercase">{t.completed_tests}</span>
            <p className="text-xl font-extrabold text-slate-900">{totalTests}</p>
          </div>
        </div>
      </div>

      {/* Table of logs */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center">
          <h3 className="font-bold text-sm text-slate-900">{t.session_log}</h3>
          <span className="text-xs text-slate-400">{t.total_sessions}: {logs.length}</span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">{t.loading_screen}</div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            {t.no_activity}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">{t.date}</th>
                  <th className="py-3 px-4">{t.login_time}</th>
                  <th className="py-3 px-4">{t.study_duration_label}</th>
                  <th className="py-3 px-4">{t.lesson_count}</th>
                  <th className="py-3 px-4">{t.test_count}</th>
                  <th className="py-3 px-4">{t.session_status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const durationMin = Math.floor(log.study_duration_seconds / 60);
                  const loginDate = new Date(log.login_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  return (
                    <tr key={log.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-semibold text-slate-900 flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{log.session_date}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{loginDate}</td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {durationMin} {t.minutes} ({log.study_duration_seconds % 60} {t.seconds})
                      </td>
                      <td className="py-3 px-4 text-slate-700">{log.lessons_viewed_count || 0}</td>
                      <td className="py-3 px-4 text-slate-700">{log.tests_taken_count || 0}</td>
                      <td className="py-3 px-4">
                        {log.is_active_session ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {t.live_session}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
                            {t.finished_session}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
