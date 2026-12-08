import React, { useState } from 'react';
import { Check, Eye, EyeOff, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getPasswordStrength } from '../utils/passwordStrength';

interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: React.ReactNode;
  /** Show the red/yellow/green strength meter with requirements checklist. */
  showStrength?: boolean;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  leftIcon,
  className = '',
  showStrength = false,
  value,
  ...props
}) => {
  const [visible, setVisible] = useState(false);
  const { language } = useLanguage();
  const passwordValue = typeof value === 'string' ? value : '';
  const strength = getPasswordStrength(passwordValue, language);

  return (
    <div>
      <div className="relative">
        <input
          {...props}
          value={value}
          type={visible ? 'text' : 'password'}
          className={`${className} pr-10`}
        />
        {leftIcon}
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Parolni yashirish' : "Parolni ko'rish"}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {showStrength && passwordValue && (
        <div className="mt-1.5 space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="flex flex-1 gap-1">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-1.5 flex-1 rounded-full transition-colors duration-300"
                  style={{ backgroundColor: i <= strength.level ? strength.color : '#e2e8f0' }}
                />
              ))}
            </div>
            <span className="text-[10px] font-extrabold" style={{ color: strength.color }}>
              {strength.label}
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-x-2 gap-y-0.5">
            {strength.checks.map((check) => (
              <li
                key={check.id}
                className={`flex items-center gap-1 text-[10px] font-semibold ${check.met ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}
              >
                {check.met ? <Check className="h-3 w-3 shrink-0" /> : <X className="h-3 w-3 shrink-0" />}
                <span>{check.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
