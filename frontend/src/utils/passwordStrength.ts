export interface PasswordCheck {
  id: 'length' | 'upper' | 'digit' | 'special';
  label: string;
  met: boolean;
}

export interface PasswordStrength {
  /** 0 = easy (red), 1 = medium (yellow), 2 = strong (green), -1 = empty */
  level: 0 | 1 | 2 | -1;
  color: string;
  label: string;
  checks: PasswordCheck[];
  strongEnough: boolean;
}

const LABELS: Record<string, { weak: string; medium: string; strong: string; checks: Record<PasswordCheck['id'], string> }> = {
  uz: {
    weak: 'Oson parol',
    medium: "O'rtacha parol",
    strong: 'Kuchli parol',
    checks: {
      length: 'Kamida 8 belgi',
      upper: 'Katta harf (A-Z)',
      digit: 'Son (0-9)',
      special: 'Maxsus belgi (!@#$…)',
    },
  },
  ru: {
    weak: 'Лёгкий пароль',
    medium: 'Средний пароль',
    strong: 'Надёжный пароль',
    checks: {
      length: 'Минимум 8 символов',
      upper: 'Заглавная буква (A-Z)',
      digit: 'Цифра (0-9)',
      special: 'Спецсимвол (!@#$…)',
    },
  },
  en: {
    weak: 'Easy password',
    medium: 'Medium password',
    strong: 'Strong password',
    checks: {
      length: 'At least 8 characters',
      upper: 'Uppercase letter (A-Z)',
      digit: 'Digit (0-9)',
      special: 'Special character (!@#$…)',
    },
  },
};

export function getPasswordStrength(password: string, lang = 'uz'): PasswordStrength {
  const dict = LABELS[lang] || LABELS.uz;
  const pw = password || '';
  const checks: PasswordCheck[] = [
    { id: 'length', label: dict.checks.length, met: pw.length >= 8 },
    { id: 'upper', label: dict.checks.upper, met: /[A-ZА-ЯЁ]/.test(pw) },
    { id: 'digit', label: dict.checks.digit, met: /\d/.test(pw) },
    { id: 'special', label: dict.checks.special, met: /[^A-Za-zА-Яа-яЁё0-9]/.test(pw) },
  ];

  if (!pw) {
    return { level: -1, color: '#e2e8f0', label: '', checks, strongEnough: false };
  }

  const metCount = checks.filter((c) => c.met).length;
  const strongEnough = metCount === checks.length;

  if (strongEnough) {
    return { level: 2, color: '#22c55e', label: dict.strong, checks, strongEnough };
  }
  if (metCount >= 2) {
    return { level: 1, color: '#f59e0b', label: dict.medium, checks, strongEnough };
  }
  return { level: 0, color: '#ef4444', label: dict.weak, checks, strongEnough };
}

export function isStrongPassword(password: string): boolean {
  return getPasswordStrength(password).strongEnough;
}
