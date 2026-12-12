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

> Agar `SECRET_KEY` env o'rnatilmagan bo'lsa, ilova `backend/.secret_key` faylida barqaror kalit yaratib saqlaydi. Bu restartdan keyin tokenlar va sessiyalar buzilmasligi uchun kerak. Bu fayl GitHubga qo'shilmaydi.

### Ma'lumotlar bazasi — MongoDB Atlas

Loyiha lokalda ham, deployda ham MongoDB Atlas bilan ishlaydi
(`django-mongodb-backend`). Konteyner ichida baza xizmati yo'q.

1. Atlas'da klaster yarating, **Database Access** bo'limida foydalanuvchi qo'shing.
2. **Network Access** bo'limida server IP manzilini (yoki `0.0.0.0/0`) ruxsat eting.
3. **Connect → Drivers** dan connection string'ni oling va panel/`.env` ga yozing:

```env
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
MONGODB_NAME=fastprava
```

Konteyner ishga tushganda bazani kutadi, `migrate` bilan kolleksiya va indekslarni
yaratadi. Lokal: `.env` ga `MONGODB_URI` yozing va `run_servers.bat` ni ishga tushiring.

> Yozuvlar ID'si endi son emas, 24 belgili ObjectId (masalan `6750f0c2a1b2c3d4e5f60718`).
> Excel importidagi `category_id` ustuniga ham shu ID yoziladi.

**Eski ma'lumotlarni ko'chirish (bir marta):** Atlas bazasi bo'sh bo'lsa, konteyner
birinchi ishga tushishda barcha ma'lumotni avtomatik ko'chiradi: `LEGACY_DATABASE_URL`
qo'yilgan bo'lsa PostgreSQL'dan, aks holda volume'dagi eng yangi SQLite fayldan
(`/data/db.sqlite3`). `IMPORT_LEGACY=0` buni o'chiradi. Qo'lda:

```bash
LEGACY_DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME python manage.py import_legacy
# yoki eski SQLite fayldan:
python manage.py import_legacy --sqlite /yol/db.sqlite3
```

Import faqat bo'sh bazaga qilinadi; ID'lar yangi ObjectId'larga almashtiriladi va
barcha bog'lanishlar saqlanadi. Ko'chirib bo'lgach `LEGACY_DATABASE_URL` ni o'chiring.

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

## 7. Parolni tiklash (akkauntga kirib bo'lmasa)

Muhim: GitHubdagi kod yangilanishi **hostingdagi bazadagi parollarni o'zgartirmaydi**. Parollar har bir serverning bazasida alohida saqlanadi.

### Variant A — Terminal / SSH bo'lsa

```bash
cd <loyiha>/backend
python manage.py set_password superadmin <yangi_parol>
```

Boshqa akkauntlar uchun ham xuddi shunday:

```bash
python manage.py set_password admin <yangi_parol>
python manage.py set_password nodirbek <yangi_parol>
```

### Variant B — Terminal bo'lmasa (env orqali)

Hosting panelida **Environment variables** bo'limiga qo'shing:

```env
BOOTSTRAP_SUPERADMIN_USERNAME=superadmin
BOOTSTRAP_SUPERADMIN_PASSWORD=<yangi_kuchli_parol>
```

So'ng **Restart** qiling. Ilova ishga tushganda superadmin paroli shu qiymatga o'rnatiladi (parol kodda saqlanmaydi).

Kirgandan keyin bu ikki env o'zgaruvchini **o'chirib qo'ying** (aks holda har restartda parol yana shu qiymatga qaytadi).

### Boshqa akkauntlar parolini almashtirish

Superadmin sifatida kirgach:

- `/panel/superadmin/` — adminlar parolini yangilash
- `/panel/admin/` — o'quvchi (USER) parolini yangilash

---

## 8. Tez-tez uchraydigan xatolar

| Xato | Sabab | Yechim |
|---|---|---|
| `DisallowedHost` | `ALLOWED_HOSTS` da domen yo'q | `ALLOWED_HOSTS = ["*"]` (kodda qilingan), qayta deploy + restart |
| `404` faqat `/admin/` ishlaydi | eski `config` scaffold ishlatilgan | `config/` endi real sozlamalarga yo'naltirilgan — qayta deploy + restart |
| `SECRET_KEY ... required` | `DEBUG=False`, kalit yo'q | `SECRET_KEY` qo'shish |
| Login ishlamayapti / "Parol noto'g'ri" | hosting bazasidagi parol boshqacha | 7-bo'lim: parolni tiklash |
| `Given token not valid for any token type` | brauzerda eski token qolgan yoki `SECRET_KEY` o'zgargan | sayt ma'lumotlarini (localStorage) tozalash; yangi kodda `SECRET_KEY` barqaror |
| API 404 / tarmoq xatosi | frontend buildda API URL yo'q | `VITE_API_BASE_URL` bilan qayta build |
| Statik fayllar chiqmaydi | `collectstatic` qilinmagan | `python manage.py collectstatic` |
| Rasm yuklanmaydi | `MEDIA_ROOT` yozishga ruxsat yo'q | `media/` papkaga 755 huquq |

---

## 9. Ilovalarga "yangi versiya mavjud" xabari

O'rnatilgan PWA/APK ilovalar har 60 soniyada serverdagi `/version.json` ni tekshiradi.
Yangi reliz chiqarishda faqat bitta joyni o'zgartiring:

1. `frontend/src/version.ts` dagi `APP_VERSION` ni oshiring (masalan `1.1.0` → `1.2.0`).
2. `npm run build` — build `dist/version.json` ni avtomatik yozadi.
3. Deploy + restart. Eski ilovada "Yangi versiya mavjud!" banner chiqadi:
   brauzer/PWA foydalanuvchisi "Hozir yangilash"ni bosadi, APK foydalanuvchisi yangi APK'ni yuklab oladi.

APK'ni qayta yig'ishdan oldin `frontend/public/downloads/fastprava-android.apk` ni
vaqtincha olib tashlang: aks holda Capacitor eski APK'ni yangi APK ichiga ham
jo'naltiradi va fayl hajmi ikki barobar oshadi. Tartib:

```bash
cd frontend
rm public/downloads/fastprava-android.apk   # PowerShell: Remove-Item ...
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug && cd ..
cp android/app/build/outputs/apk/debug/app-debug.apk public/downloads/fastprava-android.apk
npm run build   # dist ichiga APK nusxasini qo'shadi
```

---

## 10. Docker bilan joylashtirish (hosting panel)

Panel Docker image'ni o'zi qursa, quyidagi sozlamalar ishlatiladi:

| Sozlama | Qiymat |
|---|---|
| Build context | Repo ildizi (`.`) |
| Dockerfile | `Dockerfile` (ildizda) yoki `deployment/Dockerfile.backend` |
| Compose fayl | `docker-compose.yml` (ildizda: ilova; baza — MongoDB Atlas) |
| Port | `8000` |
| Health check | `GET /health` → `200 {"status":"ok"}` |

Image ichida:

- `frontend/dist` tayyor holda kiradi — Node/npm build kerak emas.
- `collectstatic` build vaqtida bajariladi.
- `docker-entrypoint.sh` konteyner ishga tushganda:
  1. MongoDB Atlas tayyor bo'lishini kutadi (`DB_WAIT_SECONDS`, standart 90 s) va
     ulana olmasa logda aniq sababini yozadi;
  2. `migrate`ni 5 martagacha qayta urinib qo'llaydi;
  3. bir marta: `LEGACY_DATABASE_URL` bo'lsa, eski PostgreSQL ma'lumotlarini bo'sh
     MongoDB'ga ko'chiradi.
- `backend/static/management.css` kabi fayllar `.dockerignore` tomonidan kesilmaydi.

Muhim env o'zgaruvchilar (panelda):

```env
DEBUG=False
SECRET_KEY=<uzun tasodifiy kalit>
ALLOWED_HOSTS=*
# MongoDB Atlas
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
MONGODB_NAME=fastprava
```

> `DEBUG` endi kodda standart `False`. Lokal ishlash uchun `run_servers.bat` /
> `run_servers.ps1` o'zi `DEBUG=True` qo'yadi.

Superadminni env orqali (re)yaratish — panelda shell bo'lmasa ham ishlaydi:

```env
BOOTSTRAP_SUPERADMIN_USERNAME=superadmin
BOOTSTRAP_SUPERADMIN_PASSWORD=<kuchli_parol>
```

Bu env qo'yilsa, har startda shu foydalanuvchi superadmin sifatida tiklanadi.
O'chirilgan foydalanuvchilar/darsliklar/belgilar esa qaytmaydi.

Agar panel baza image'ni yuklay olmasa (Docker Hub / mirror timeout), build argument
bilan boshqa manbadan oling:

```bash
docker build --build-arg BASE_IMAGE=python:3.12-slim -t fastprava .
```

Docker bilan bog'liq xatolar:

| Xato | Sabab | Yechim |
|---|---|---|
| `failed to compute cache key: requirements.txt not found` | build context noto'g'ri (masalan `deployment/`) | context = repo ildizi |
| `failed to pull ... python:3.12-slim` | registry timeout | `--build-arg BASE_IMAGE=mirror.gcr.io/library/python:3.12-slim` yoki `python:3.12-slim` |
| `required variable SECRET_KEY is missing` | `.env` fayl yo'q | ildiz `docker-compose.yml`ni ishlating yoki env qo'shing |
| `MongoDB ... is not reachable` / `ServerSelectionTimeoutError` | Atlas Network Access server IP'ni bloklayapti yoki `MONGODB_URI` noto'g'ri | Atlas → Network Access'ga server IP (yoki `0.0.0.0/0`) qo'shing, login/parolni tekshiring. Parolda maxsus belgilar bo'lsa URL-encode qiling |
| `ImproperlyConfigured: STATICFILES_DIRS` | `backend/static` image'ga tushmagan | `.dockerignore`da faqat `/static` (ildiz) chiqariladi |
| Login 500 | baza bo'sh / migratsiya qo'llanmagan | `docker-entrypoint.sh` + `wsgi.py` migratsiyani o'zi qo'llaydi — qayta deploy |
| Panel "unhealthy" deydi | `/health` 404 yoki baza tayyor emas | `/health` `db` holatini ham qaytaradi (200/503) |

---

## Telegram bot va texnik xizmat rejimi

### 1. Bot yaratish

1. Telegramda **@BotFather** ga o'ting.
2. `/newbot` → nom va username bering (oxiri `bot` bilan tugashi kerak).
3. BotFather bergan **token**ni nusxalang.
4. Botni o'zingizga admin qiling: botda `/start` yuboring (birinchi foydalanuvchi
   avtomatik superadmin bo'ladi). Xavfsizlik uchun oldindan
   `TELEGRAM_SETUP_CODE` qo'yib, `/start <kod>` bilan tasdiqlang.

### 2. Env o'zgaruvchilari (hosting panel → Environment)

```env
TELEGRAM_BOT_TOKEN=123456:ABC...
TELEGRAM_SETUP_CODE=<ixtiyoriy_maxfiy_kod>
TELEGRAM_SUPERADMIN_IDS=123456789,987654321
RUN_TELEGRAM_BOT=1
SITE_PUBLIC_URL=https://fastprava-uz.itc-host.uz
```

Saqlang va **Deploy / Restart** qiling. `docker-entrypoint.sh` botni long-polling
rejimida avtomatik ishga tushiradi va to'xtab qolsa 10 soniyada qayta ko'taradi.
Loglar: `/tmp/fastprava-telegram-bot.log` (container ichida).

> Long polling ishlatiladi — shu sababli bitta container yetarli. Bir nechta
> replica qo'yilsa, har biri Telegramdan update olib, xabarlar ikki marta
> kelishi mumkin. Bunga faqat bitta `web` konteyner ishlatish bilan yo'l qo'yilmaydi.

### 3. Superadmin paneli

Saytda superadmin sifatida kiring → **/superadmin** → **Telegram bot** bo'limi:

- **Texnik xizmat rejimi** — bitta tugma bilan yoqish/o'chirish. Yoqilganda:
  saytda banner va toast, botdagi barcha foydalanuvchilar hamda kanalga xabar.
  O'chirilganda "texnik ishlar hal qilindi" xabari yuboriladi.
- **Xabar yuborish** — saytga (toast), bot foydalanuvchilariga, kanalga yoki hammaga.
- **Murojaatlar** — foydalanuvchilar yuborgan matn, rasm va videolar Telegram'dagi
  asl xabar bilan keladi; admin shu yerdan javob yozadi.
- **Bot adminlari** — Telegram ID bo'yicha qo'shish/olib tashlash.
- **Sayt adminlari** — username yoki telefon bo'yicha admin qilish/olib tashlash.
- **Kanallar** — e'lon kanalini ulash va majburiy obuna kanallarini qo'shish.
- **Premium emoji** — Telegram Premium emoji ID sini saqlash; bot xabarlarida ishlatiladi.
- **Tugma rangi** — rangli doira emoji tanlanadi (Telegram tugmalarning haqiqiy
  rangini o'zgartirishga ruxsat bermaydi).

Oddiy foydalanuvchilar botda **/start** orqali menyu, **Adminga yozish** orqali
murojaat yuboradi. Admin javobi foydalanuvchiga bot orqali qaytadi.


