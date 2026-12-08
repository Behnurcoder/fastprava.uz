# FASTPRAVA.UZ — FULL STACK ONLINE DRIVING EXAM LMS PLATFORM

**FASTPRAVA.UZ** — O'zbekiston Respublikasi Yo'l Harakati Qoidalari (YHQ) va davlat YHXX haydovchilik imtihonlariga tayyorlovchi professional, xavfsiz va kengaytiriladigan zamonaviy LMS platformasi.

---

## 🚀 ASOSIY TEXNOLOGIYALAR

### Backend
- **Python 3.12+ & Django 5.x**
- **Django REST Framework (DRF)**
- **PostgreSQL / SQLite** (PostgreSQL tayyor, avtomatik fallback bilan)
- **SimpleJWT (JWT Authentication)**
- **OpenPyXL** (Excel XLSX import va shablonlar eksporti)
- **Celery & Redis** (Fon vazifalari uchun)
- **Real-Time Middleware** (Audit Logging & System Performance Monitoring)

### Frontend
- **React 18+ (Vite)**
- **TypeScript** (Strict Type Safety)
- **Tailwind CSS v3**
- **Lucide Icons**
- **Axios** (JWT interceptor va token auto-refresh)
- **Trilingual i18n System** (O'zbek, Rus, Ingliz tillari)

---

## 👥 TIZIM ROLLARI VA HUQUQLAR (RBAC)

1. **SUPERADMIN**: Mutlaq boshqaruvchi. Real server va DB monitoringi, barcha adminlarni yaratish va har biri uchun 10 xil granular ruxsatlarni belgilash, barcha foydalanuvchilarning hisoblarini boshqarish, sayt global sozlamalari, audit log jurnali.
2. **ADMIN**: Superadmin tomonidan berilgan huquqlar doirasida (Foydalanuvchilarni ko'rish/tahrirlash, Testlar yaratish, Excel import qilish, Darsliklar, Belgilar, Amaliy videolar, Davomat, Murojaatlarga javob).
3. **USER (O'quvchi)**: Shaxsiy kabinet, Shablon testlar, Aralash imtihon testlari, Jonli imtihon simulyatori (server-side taymer va javob tekshiruvi), Video darsliklar, Yo'l belgilari, Amaliy boshqaruv, Jonli davomat kuzatuvi, Adminga murojaat, 24/7 AI Murabbiy, Profil va Tariflar.

---

## 🔑 SINOV HISOBLARI

Xavfsizlik uchun login va parollar kodda saqlanmaydi.

**Superadmin yaratish:**
```powershell
cd backend
python manage.py createsuperuser
```
`createsuperuser` hisobi `django-admin` va `/panel/` uchun superadmin sifatida ishlaydi.

**Demo hisoblar (superadmin, admin, o'quvchi) — ixtiyoriy:**
`.env` faylida `SEED_SUPERADMIN_*`, `SEED_ADMIN_*` va `SEED_USER_*` o'zgaruvchilarini o'rnatib, `python manage.py seed_data` buyrug'ini ishlating. Bu React admin panel uchun `role=SUPERADMIN` bo'lgan hisob yaratadi. `.env.example` faylida barcha kerakli o'zgaruvchilar namuna bilan ko'rsatilgan.

---

## 🛠 ISHGA TUSHIRISH (POWERSHELL / WINDOWS)

### 1-usul: Bir bosishda ishga tushirish (Tavsiya etiladi)

```powershell
# fastprava papkasida:
.\run_servers.ps1
# yoki
run_servers.bat
```

### 2-usul: Alohida terminallarda ishga tushirish

**Backend:**
```powershell
cd C:\Users\NM\fastprava\backend
python manage.py runserver 0.0.0.0:8000
```

**Frontend:**
```powershell
cd C:\Users\NM\fastprava\frontend
npm run dev -- --host
```

- **Frontend interfeysi:** `http://localhost:5173`
- **Backend API:** `http://localhost:8000/api/`
- **Django Admin:** `http://localhost:8000/django-admin/`

---

## 📊 EXCEL SHABLONLARI VA IMPORT

Admin panelida 3 ta alohida Excel shabloni mavjud:
1. **Shablon test savollari shabloni** (`fastprava_savollar_shabloni.xlsx`)
   - Ustunlar: `question`, `option_a`, `option_b`, `option_c`, `option_d`, `correct_answer`, `explanation`, `category`, `image`, `time_limit`
2. **Amaliy boshqaruv videolari shabloni** (`fastprava_amaliy_videolar_shabloni.xlsx`)
   - Ustunlar: `title`, `description`, `category`, `video_url`, `duration`, `thumbnail_url`, `license_category`
3. **Aralash testlar shabloni** (`fastprava_aralash_testlar_shabloni.xlsx`)

Import jarayonida oldindan **Preview (Dry Run)** amalga oshiriladi, xatoliklar qator raqamlari bilan hisobot qilinadi va takroriy savollar avtomatik aniqlanadi.

---

## 🛡 XAVFSIZLIK VA IMTIHON MEXANIZMI

- Imtihon davomida `is_correct` qiymati frontendga hech qachon oshkor qilinmaydi.
- Har bir javob backend API orqali serverda tekshiriladi (`/api/tests/exam/{id}/submit_answer/`).
- Imtihon vaqti qat'iy ravishda serverda hisoblanadi va vaqt tugaganda test avtomatik yakunlanadi.
- Barcha admin harakatlari, parollarni tiklash va bloklashlar o'chirib bo'lmaydigan `AuditLog` modelida saqlanadi.
- Real System Monitoring orqali DB ping vaqtidan tortib sekin ishlovchi endpointlar real vaqtda kuzatiladi.
