"""Telefon raqamlarini O'zbekiston formatiga keltirish yordamchilari."""

import re


def normalize_uzbek_phone(value):
    """Raqamni ``+998XXXXXXXXX`` ko'rinishiga keltiradi.

    Quyidagi ko'rinishlar qabul qilinadi:
      - ``901234567``          (faqat 9 ta raqam)
      - ``998901234567``       (mamlakat kodi bilan)
      - ``+998 90 123 45 67``  (formatlangan ko'rinish)

    Noto'g'ri format yoki 9 tadan boshqa son miqdorida ``ValueError`` tashlanadi.
    """
    raw = (value or '').strip()
    digits = re.sub(r'\D', '', raw)

    # Faqat 9 ta raqam bo'lsa, ularning o'zi abonent raqami hisoblanadi.
    # 998 bilan boshlangan va 9 tadan uzun bo'lsa, mamlakat kodi olib tashlanadi.
    if len(digits) > 9 and digits.startswith('998'):
        digits = digits[3:]

    if not re.fullmatch(r'\d{9}', digits):
        raise ValueError(
            'Telefon raqami formati noto‘g‘ri. "+998" dan keyin 9 ta raqam kiriting.'
        )

    return '+998' + digits
