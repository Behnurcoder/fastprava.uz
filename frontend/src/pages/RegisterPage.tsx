import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { PasswordInput } from '../components/PasswordInput';
import { isStrongPassword } from '../utils/passwordStrength';
import { Car, User, Mail, AlertCircle, ArrowRight } from 'lucide-react';

/** Faqat abonent raqamining 9 tasini qoldiradi. To'liq nusxa yopishtirilsa ham ishlaydi. */
const normalizePhoneDigits = (value: string): string => {
  const digits = value.replace(/\D/g, '');
  const local = digits.length > 9 && digits.startsWith('998') ? digits.slice(3) : digits;
  return local.slice(0, 9);
};

export const RegisterPage: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    username: '',
    phone_number: '',
    email: '',
    driving_category: 'B',
    study_center: '',
    password: '',
    password_confirm: '',
  });

  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'phone_number') {
      const digits = normalizePhoneDigits(value);
      setFormData((prev) => ({ ...prev, phone_number: digits }));
      if (digits.length === 9) setPhoneError(null);
      return;
    }
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (formData.password !== formData.password_confirm) {
      setError("Parollar bir-biriga mos kelmadi.");
      return;
    }

    if (formData.phone_number.length !== 9) {
      const message = t.phone_format_error;
      setPhoneError(message);
      setError(message);
      return;
    }

    setLoading(true);

    try {
      await apiClient.post('/auth/register/', {
        ...formData,
        phone_number: `+998${formData.phone_number}`,
      });
      navigate('/login', { state: { registrationPending: true, username: formData.username } });
    } catch (err: any) {
      const respData = err.response?.data;
      let msg = "Ro'yxatdan o'tishda xatolik.";
      if (respData) {
        if (typeof respData === 'string') msg = respData;
        else if (respData.username) msg = `Login: ${respData.username[0]}`;
        else if (respData.phone_number) msg = `Telefon: ${respData.phone_number[0]}`;
        else if (respData.password) msg = respData.password[0];
        else if (respData.error) msg = respData.error;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl space-y-6 dark:[&_label]:text-slate-300 dark:[&_input]:bg-slate-800 dark:[&_input]:text-white dark:[&_input]:border-slate-700 dark:[&_select]:bg-slate-800 dark:[&_select]:text-white dark:[&_select]:border-slate-700">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-600 text-white shadow-md mb-2">
            <Car className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">{t.register_title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.login_subtitle}</p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center space-x-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t.first_name}</label>
              <input
                type="text"
                name="first_name"
                required
                value={formData.first_name}
                onChange={handleChange}
                placeholder="Jasur"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.last_name}</label>
              <input
                type="text"
                name="last_name"
                required
                value={formData.last_name}
                onChange={handleChange}
                placeholder="Karimov"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.username}</label>
              <input
                type="text"
                name="username"
                required
                value={formData.username}
                onChange={handleChange}
                placeholder="jasur_k"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.phone_number}</label>
              <div
                className={`flex items-stretch w-full rounded-xl border overflow-hidden bg-slate-50 dark:bg-slate-800 focus-within:ring-2 focus-within:ring-brand-500 ${
                  phoneError ? 'border-red-400' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <span className="flex items-center px-3 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 border-r border-slate-200 dark:border-slate-600 select-none">
                  +998
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="tel-national"
                  name="phone_number"
                  required
                  maxLength={9}
                  value={formData.phone_number}
                  onChange={handleChange}
                  placeholder="901234567"
                  className="w-full px-3 py-2 text-xs bg-transparent text-slate-900 dark:text-white outline-none"
                />
              </div>
              {phoneError && (
                <p className="mt-1 text-[11px] font-medium text-red-600">{phoneError}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.email}</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="jasur@gmail.com"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.driving_category}</label>
              <select
                name="driving_category"
                value={formData.driving_category}
                onChange={handleChange}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="A">A - Mototsikllar</option>
                <option value="B">B - Yengil avtomobillar</option>
                <option value="C">C - Yuk avtomobillari</option>
                <option value="D">D - Avtobuslar</option>
                <option value="BE">BE - Yengil tirkamali</option>
                <option value="CE">CE - Yuk tirkamali</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t.study_center}</label>
            <input
              type="text"
              name="study_center"
              value={formData.study_center}
              onChange={handleChange}
              placeholder="Masalan: AvtoLider Toshkent"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.password}</label>
              <PasswordInput
                name="password"
                required
                minLength={8}
                showStrength
                value={formData.password}
                onChange={handleChange}
                placeholder="Kamida 8 belgi: katta harf, son, maxsus belgi"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.password_confirm}</label>
              <PasswordInput
                name="password_confirm"
                required
                minLength={8}
                value={formData.password_confirm}
                onChange={handleChange}
                placeholder="Parolni takrorlang"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading || !isStrongPassword(formData.password)}
              className="w-full py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <span>{loading ? "Yaratilmoqda..." : t.register_btn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          <span>{t.have_account} </span>
          <Link to="/login" className="font-bold text-brand-600 hover:underline">
            {t.login_btn}
          </Link>
        </div>
      </div>
    </div>
  );
};
