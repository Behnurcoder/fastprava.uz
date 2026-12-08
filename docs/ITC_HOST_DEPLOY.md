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

## 2. WSGI / settings

Repo rootidagi `config/` endi real `backend/fastprava_core` sozlamalari va URL'lariga yo'naltirilgan (compatibility shim). Shuning uchun hosting panel `config.settings` yoki `fastprava_core.settings` ni tanlasa ham sayt bir xil ishlaydi.

Tavsiya etilgan (aniq) sozlamalar:

```
Application root : <loyiha papkasi>/backend
WSGI entry point : fastprava_core.wsgi:application
DJANGO_SETTINGS_MODULE : fastprava_core.settings
```

Agar panel faqat repo rootni tanisa, hech narsani o'zgartirmasdan `config.wsgi:application` bilan ham ishlaydi.

---

## 3. Environment variables

Hosting panelida (yoki `backend/.env` faylida) quyidagilar bo'lishi shart:

```env
DEBUG=False
SECRET_KEY=<uzun tasodifiy kalit>
ALLOWED_HOSTS=*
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

Sababi: `ALLOWED_HOSTS` da domen yo'q edi. Kodda endi `ALLOWED_HOSTS = ["*"]` qilib qo'yilgan — har qanday domendan kirish mumkin.

Yechim:

1. Kodning oxirgi versiyasini hostingga qayta yuklang (`git pull` / deploy).
2. Restart qiling.

---

## 6. Frontend

Tayyor build (`frontend/dist/`) repoga qo'shilgan. Django productionda uni o'zi beradi:

- `/` — React ilovasi
- `/api/` — REST API
- `/panel/` — Django panel

Agar frontendni o'zgartirsangiz, qayta build qilib, `dist` ni commit qiling:

```powershell
cd frontend
npm install
npm run build
cd ..
git add -f frontend/dist
git commit -m "Update frontend build"
git push origin main
```

Build vaqtida API manzili alohida ko'rsatilishi shart emas — frontend shu domenning `/api/` qismiga murojaat qiladi.

---

## 7. Tez-tez uchraydigan xatolar

| Xato | Sabab | Yechim |
|---|---|---|
| `DisallowedHost` | `ALLOWED_HOSTS` da domen yo'q | `ALLOWED_HOSTS = ["*"]` (kodda qilingan), qayta deploy + restart |
| `404` faqat `/admin/` ishlaydi | eski `config` scaffold ishlatilgan | `config/` endi real sozlamalarga yo'naltirilgan — qayta deploy + restart |
| `SECRET_KEY ... required` | `DEBUG=False`, kalit yo'q | `SECRET_KEY` qo'shish |
| API 404 / tarmoq xatosi | frontend buildda API URL yo'q | `VITE_API_BASE_URL` bilan qayta build |
| Statik fayllar chiqmaydi | `collectstatic` qilinmagan | `python manage.py collectstatic` |
| Rasm yuklanmaydi | `MEDIA_ROOT` yozishga ruxsat yo'q | `media/` papkaga 755 huquq |
