# ITC-HOST.UZ ga joylashtirish (deploy) qo'llanmasi

Bu loyiha ikki qismdan iborat:

- `backend/` — Django REST API
- `frontend/` — React (Vite) sayt

Domen: `https://fastprava-uz.itc-host.uz`

---

## 1. GitHubdan kodni olish

Hosting panelida **Git / Git Pull / Deploy** bo'limi bo'lsa:

- Repository: `https://github.com/Behnurcoder/fastprava.uz`
- Branch: `main`

Yoki kodni ZIP qilib yuklab, app rootga chiqarib qo'ying.

---

## 2. Muhim: to'g'ri WSGI fayl

Repo rootidagi `config/` papkasi — bo'sh Django scaffold. Uni ishlatmang!

To'g'ri sozlamalar:

```
Application root : <loyiha papkasi>/backend
WSGI entry point : fastprava_core.wsgi:application
DJANGO_SETTINGS_MODULE : fastprava_core.settings
```

Agar panel faqat repo rootni tanisa, app root sifatida `backend` papkasini ko'rsating.

---

## 3. Environment variables

Hosting panelida (yoki `backend/.env` faylida) quyidagilar bo'lishi shart:

```env
DEBUG=False
SECRET_KEY=<uzun tasodifiy kalit>
ALLOWED_HOSTS=fastprava-uz.itc-host.uz,localhost,127.0.0.1
CSRF_TRUSTED_ORIGINS=https://fastprava-uz.itc-host.uz
```

`SECRET_KEY` yaratish (lokal kompyuterda):

```powershell
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

> `DEBUG=False` bo'lganda `SECRET_KEY` bo'lmasa ilova ishga tushmaydi.

### Ma'lumotlar bazasi

Variant A — SQLite (eng oddiy, kichik loyiha uchun):

```env
# DATABASE_URL yozilmasa, avtomatik SQLite ishlatiladi
```

Variant B — PostgreSQL (hostingda mavjud bo'lsa tavsiya etiladi):

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME
```

---

## 4. Kutubxonalarni o'rnatish va migratsiya

Hosting terminali / SSH mavjud bo'lsa:

```bash
cd backend
python -m pip install -r ../requirements.txt
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py createsuperuser
```

`createsuperuser` orqali `django-admin` va `/panel/` uchun superadmin yaratiladi.

---

## 5. Restart va tekshirish

Panelda **Restart** qiling, so'ng:

- `https://fastprava-uz.itc-host.uz/api/tests/tests/` — API javob berishi kerak
- `https://fastprava-uz.itc-host.uz/panel/login/` — Django panel
- `https://fastprava-uz.itc-host.uz/django-admin/` — Django admin

### `DisallowedHost` xatosi chiqsa

Xato matni:

```
Invalid HTTP_HOST header: 'fastprava-uz.itc-host.uz'.
You may need to add 'fastprava-uz.itc-host.uz' to ALLOWED_HOSTS.
```

Sababi: `ALLOWED_HOSTS` da domen yo'q yoki env o'zgarmagan.

Yechim:

1. `ALLOWED_HOSTS=fastprava-uz.itc-host.uz,localhost,127.0.0.1` qo'shing.
2. `.env` faylini `backend/` ichiga ham qo'yib ko'ring (settings ikkala joydan o'qiydi).
3. Restart qiling.

---

## 6. Frontendni build qilish

Frontend alohida joylashtiriladi (statik sayt sifatida) yoki Nginx orqali beriladi.
Build vaqtida API manzili domen bo'lishi shart:

```powershell
cd frontend
npm install
$env:VITE_API_BASE_URL="https://fastprava-uz.itc-host.uz/api"
npm run build
```

Natija: `frontend/dist/` — shu papkani saytning public/static ildiziga qo'ying.

Agar frontend va backend bitta domenda bo'lsa, Nginx (yoki hosting sozlamasi) `/api/` ni backendga, qolganini `frontend/dist` ga yo'naltirishi kerak.

---

## 7. Tez-tez uchraydigan xatolar

| Xato | Sabab | Yechim |
|---|---|---|
| `DisallowedHost` | `ALLOWED_HOSTS` da domen yo'q | env ga domenni qo'shish |
| `404` faqat `/admin/` ishlaydi | noto'g'ri settings (`config.settings`) | `fastprava_core.settings` ishlatish |
| `SECRET_KEY ... required` | `DEBUG=False`, kalit yo'q | `SECRET_KEY` qo'shish |
| API 404 / tarmoq xatosi | frontend buildda API URL yo'q | `VITE_API_BASE_URL` bilan qayta build |
| Statik fayllar chiqmaydi | `collectstatic` qilinmagan | `python manage.py collectstatic` |
| Rasm yuklanmaydi | `MEDIA_ROOT` yozishga ruxsat yo'q | `media/` papkaga 755 huquq |
