# الواجهة الخلفية (API) — منظومة الخدمات المرورية الرقمية

خادم REST يخدم الواجهات الثلاث: تطبيق المواطن، وتطبيق رجل المرور، والمنصة الإدارية.

| المكوّن | الاختيار |
|---|---|
| اللغة والإطار | Node.js 24 + TypeScript (strict) + Fastify 5 |
| قاعدة البيانات | MySQL 8.4 عبر Prisma 7 (مع `@prisma/adapter-mariadb`). في الإنتاج: Aiven for MySQL |
| التحقق من المدخلات | zod 4 (والمخطط نفسه يولّد توثيق OpenAPI) |
| المصادقة | JWT (HS256) بثلاثة جماهير منفصلة: `citizen`، `officer`، `staff`. كلمات المرور مخزّنة بـ bcrypt |
| الاختبارات | Vitest: اختبارات تكامل على قاعدة بيانات اختبار حقيقية |

التصميم وقراراته موثّقة في [DESIGN.md](DESIGN.md).

## التشغيل محلياً

المتطلبات: Node.js 20 أو أحدث، وMySQL 8 يعمل على `127.0.0.1:3306`.

على هذا الجهاز ثُبّت MySQL 8.4 كعملية عادية، دون مثبّت ودون خدمة Windows. ملفاته في `C:\src\mysql` وبياناته في `C:\src\mysqldata`، ويستمع على 127.0.0.1 فقط.

```powershell
Start-Process C:\src\mysql\bin\mysqld.exe -ArgumentList "--defaults-file=C:\src\mysqldata\my.ini" -WindowStyle Hidden
```

```powershell
C:\src\mysql\bin\mysqladmin.exe --defaults-file=C:\src\mysqldata\client.ini shutdown
```

أول مرة:

```powershell
cd backend; npm install
```

```powershell
copy .env.example .env
```

بعد النسخ ضع قيماً عشوائية في `JWT_SECRET` و`QR_SECRET`. ثم:

```powershell
npm run db:deploy
```

```powershell
npm run db:seed
```

```powershell
npm run dev
```

- الخادم يعمل على `http://localhost:4000`، والتوثيق التفاعلي (OpenAPI) على `http://localhost:4000/docs`.
- `GET /health` يفحص الاتصال بقاعدة البيانات.
- لإعادة تعبئة البيانات من الصفر: `$env:SEED_FORCE=1; npm run db:seed`.

### الأوامر

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | تشغيل مع إعادة التحميل التلقائي |
| `npm run build` ثم `npm start` | بناء وتشغيل نسخة الإنتاج |
| `npm run typecheck` / `npm run lint` | فحص الأنواع / ESLint |
| `npm test` | اختبارات التكامل. تُنشئ قاعدة `traffic_test` وتعيد تعبئتها في كل تشغيل |
| `npm run db:migrate` | إنشاء ترحيل جديد بعد تعديل `schema.prisma`. **راجع ملف SQL الناتج قبل اعتماده** |
| `npm run db:deploy` | تطبيق الترحيلات |

## ربط الواجهات بالخادم

الواجهات تبقى على المحاكاة افتراضياً. التحويل إلى الخادم الحقيقي مفتاح واحد في كل تطبيق.

| الواجهة | المحاكاة (افتراضي) | الخادم الحقيقي |
|---|---|---|
| المنصة الإدارية | `npm run dev` (منفذ 5173) | `npm run dev:api` (منفذ 5174). الإعدادات في `admin/.env.api`: `VITE_DATA_SOURCE=http` و`VITE_API_URL` |
| تطبيق المواطن | `flutter run -t lib/main_citizen.dart` | أضف `--dart-define=DATA_SOURCE=http --dart-define=API_URL=http://localhost:4000` |
| تطبيق رجل المرور | `flutter run -t lib/main_police.dart` | نفس المفتاحين |

- **محاكي أندرويد:** استخدم `API_URL=http://10.0.2.2:4000`.
- **جهاز حقيقي:** استخدم عنوان الحاسوب في الشبكة، واجعل `HOST=0.0.0.0` في `.env`.
- **في وضع الخادم الحقيقي** تُخفى أدوات المحاكاة: لوحة التطوير، وأزرار محاكاة المسح.

## بيانات الدخول (البيانات التجريبية فقط)

### المنصة الإدارية

| المستخدم | كلمة المرور | الدور |
|---|---|---|
| `admin` | `Admin@2026` | مدير النظام |
| `licenses` | `License@2026` | موظف ترخيص (لا يرى الحالة الجنائية) |
| `exams` | `Exams@2026` | موظف امتحانات |
| `ops` | `Ops@2026` | موظف عمليات |
| `finance` | `Finance@2026` | موظف مالية |
| `nouri` | `Nouri@2026` | حساب موقوف |

### تطبيق رجل المرور

الأرقام الوظيفية `20100` (وحدة «دورية طرابلس 1») و`20113`، وكلمة المرور لكليهما `Officer@2026`.

### تطبيق المواطن

كلمة مرور كل حسابات المواطنين: `Test1234`.

| الحساب | الحالة |
|---|---|
| `0912345678` | الحساب التجريبي الرئيسي: رخصة A تنتهي قريباً، وطلب B بموعد امتحان نظر، وطلب تجديد مرفوض، ومخالفات |
| `0921111111` و`0942222222` | اسم رباعي مكرر (أحمد محمد علي الترهوني) |
| `0913333333` | قيد المراجعة |
| `0924444444` | مرفوض |
| `0915555555` | موقوف |

- رمز استعادة كلمة المرور في التطوير: `123456`، من `OTP_DEV_CODE`. لا يوجد مزوّد رسائل SMS.
- البيانات المولّدة تأتي من مولّد البيانات الوهمية للمنصة الإدارية نفسه، لذلك تتطابق مع ما ظهر في الواجهات أثناء بنائها.

## المسارات

كل المسارات تحت `/api/v1`، والقائمة الكاملة مع المخططات في `/docs`.

| المجموعة | أمثلة |
|---|---|
| عامة | `GET /settings`، `GET /laws?query=&topic=`، `GET /laws/topics` |
| المواطن `/citizen` | `auth/login`، `auth/register`، `auth/password/{otp,verify,reset}`، `me`، `uploads`، `requests`، `licenses`، `exams/results`، `violations/:id/pay` (يتطلب ترويسة `Idempotency-Key`)، `receipts`، `incidents`، `notifications` |
| رجل المرور `/officer` | `auth/login`، `me`، `lookup/qr`، `lookup?query=`، `violations`، `summary/today`، `incidents/:id/{start,close}` |
| الإدارة `/admin` | `auth/login`، `auth/session`، `accounts`، `staff`، `permissions`، `license-requests/:id/{criminal-review,approve-eye-exam,approve-renewal,activate-conversion,reject}`، `exam-slots`، `exams/{awaiting-slot,pending-results,assign}`، `exam-bookings/:id/result`، `issuance/awaiting`، `documents`، `violations`، `payments`، `incidents/:id/assign`، `laws`، `settings`، `dashboard`، `nav-counts`، `reports/{run,export}`، `notifications` |
| الملفات | `GET /files/:id?exp=&sig=`: روابط موقّعة تنتهي صلاحيتها، تعمل في `<img>` دون رمز الدخول |

### الأخطاء

كل رد خطأ بالشكل `{ code, message, details?, fields? }`:

| الرمز | المعنى |
|---|---|
| 400 `VALIDATION` | مدخلات غير صحيحة، ومعه `fields` لكل حقل |
| 401 `UNAUTHORIZED` / `INVALID_CREDENTIALS` | غير مسجّل الدخول / بيانات دخول خاطئة |
| 403 `FORBIDDEN` / `NO_ACCESS` / `ACCOUNT_*` | لا صلاحية / لا وصول / حالة الحساب |
| 404 `NOT_FOUND` | غير موجود. يُستخدم أيضاً لموارد مواطن آخر، فلا يُكشف وجودها |
| 409 `CONFLICT` | الحالة تغيّرت، ومعه `details.reason` |
| 413 / 415 | ملف كبير جداً / نوع ملف غير مقبول |
| 429 `LOCKED` / `RATE_LIMITED` | قفل الحساب / تجاوز حد الطلبات |
| 500 `INTERNAL` | خطأ غير متوقع، ومعه `traceId` للبحث في السجلات |
