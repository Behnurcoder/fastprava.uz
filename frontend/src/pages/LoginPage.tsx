import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import apiClient, { API_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Car, Lock, User, AlertCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const registrationPending = Boolean((location.state as { registrationPending?: boolean } | null)?.registrationPending);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await apiClient.post('/auth/login/', {
        login: loginInput.trim(),
        password: password,
      });

      login(res.data.user, res.data.tokens);

      if (res.data.user.role === 'SUPERADMIN') {
        navigate('/superadmin');
      } else if (res.data.user.role === 'ADMIN') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      if (!err.response) {
        setError(`Serverga ulanib bo'lmadi (${API_BASE_URL}). Telefon va kompyuter bitta Wi-Fi da ekanini tekshiring.`);
      } else {
        const data = err.response.data;
        const msg =
          data?.error ||
          data?.detail ||
          (Array.isArray(data?.non_field_errors) ? data.non_field_errors[0] : null) ||
          "Kirishda xatolik yuz berdi.";
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl space-y-6 dark:[&_label]:text-slate-300 dark:[&_input]:bg-slate-800 dark:[&_input]:text-white dark:[&_input]:border-slate-700">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Orqaga</span>
        </Link>
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-600 text-white shadow-md mb-2">
            <Car className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">{t.login_title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.login_subtitle}</p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center space-x-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {registrationPending && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-200">
            Ro'yxatdan o'tish qabul qilindi. Admin tasdig'idan keyin shu login bilan kiring.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.login_placeholder}
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder={t.login_placeholder}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 transition pl-10"
              />
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.password_placeholder}
            </label>
            <PasswordInput
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 transition pl-10"
              leftIcon={<Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />}
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{loading ? "Kirilmoqda..." : t.login_btn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          <span>{t.no_account} </span>
          <Link to="/register" className="font-bold text-brand-600 hover:underline">
            {t.register_btn}
          </Link>
        </div>

      </div>
    </div>
  );
};
