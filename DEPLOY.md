# نشر المنظومة على الإنترنت برابط دائم

النتيجة رابط واحد مثل `https://traffic-services.onrender.com`:

| المسار | ما يفتحه |
|---|---|
| `/` | صفحة البداية، فيها روابط الواجهات الثلاث |
| `/citizen/` | تطبيق المواطن (نسخة الويب) |
| `/officer/` | تطبيق رجل المرور (نسخة الويب) |
| `/admin/` | المنصة الإدارية |
| `/docs` | توثيق الـAPI |

**التكلفة:** صفر.
- **Render** (الخادم، الخطة المجانية): ينام بعد 15 دقيقة دون زيارات، وأول فتح بعدها يأخذ قرابة دقيقة.
- **Aiven** أو **Neon** (قاعدة البيانات، الخطة المجانية).

> قبل المناقشة بدقائق افتح الرابط مرة ليستيقظ الخادم.

---

## الخطوة 1: رفع المشروع إلى GitHub

1. أنشئ حساباً في <https://github.com> إن لم يكن لديك.
2. أنشئ مستودعاً جديداً **خاصاً (Private)**، مثلاً `traffic-services`، دون README.
3. ارفع المشروع إليه. ملف `.gitignore` يستبعد الأسرار (`.env`) ومجلدات `node_modules` والبناء.

## الخطوة 2: قاعدة البيانات (Aiven)

1. أنشئ حساباً في <https://aiven.io> (يمكن الدخول بحساب GitHub أو Google).
2. **Create service** ← **PostgreSQL** ← الخطة **Free**.
   - اختر أقرب منطقة متاحة لأوروبا، مثل Frankfurt أو Amsterdam.
   - **سجّل اسم المنطقة**: يجب أن يكون الخادم على Render في منطقة قريبة منها (الخطوة 3).
3. انتظر حتى تصبح حالة الخدمة **Running** (دقيقتان تقريباً).
4. من صفحة الخدمة ← **Overview** ← **Connection information**:
   - **Service URI:** انسخه. شكله `postgres://avnadmin:PASSWORD@xxxx.aivencloud.com:12345/defaultdb?sslmode=require`
   - **CA certificate:** اضغط **Show** ثم انسخ النص كاملاً، من `-----BEGIN CERTIFICATE-----` إلى `-----END CERTIFICATE-----`.
5. **لا ترسل الـURI ولا تضعه في GitHub**، فهو يحتوي كلمة مرور القاعدة. الشهادة ليست سرية.

> لماذا الشهادة؟ Aiven يوقّع اتصال القاعدة بشهادة من جهته هو، لا من جهة عامة. الخادم يتحقق منها حتى يبقى الاتصال مشفّراً وموثوقاً. مع Neon لا حاجة لها: اترك `DATABASE_CA_CERT` فارغاً.

## الخطوة 3: الخادم على Render

1. أنشئ حساباً في <https://render.com> (يمكن الدخول بحساب GitHub).
2. اختر **New → Blueprint**، ثم اختر المستودع. سيقرأ Render ملف `render.yaml` ويطلب قيمتين:
   - `DATABASE_URL`: الـService URI من الخطوة 2.
   - `DATABASE_CA_CERT`: نص الشهادة من الخطوة 2، كما هو بكل أسطره.
   - `PUBLIC_URL`: رابط الخدمة نفسها، مثل `https://traffic-services.onrender.com`. يظهر في أعلى صفحة الخدمة. إن لم يكن معروفاً بعد، ضع أي قيمة ثم صحّحها من **Environment** بعد الإنشاء.
3. `JWT_SECRET` و`QR_SECRET` يولّدهما Render تلقائياً بقيم عشوائية.
4. **المنطقة:** `render.yaml` يضع الخادم في `frankfurt`. إن كانت قاعدتك في منطقة بعيدة (أمريكا مثلاً)، غيّر `region` إلى الأقرب منها: `oregon` أو `ohio` أو `virginia` أو `frankfurt` أو `singapore`. كل صفحة تنفّذ عدة استعلامات، والمسافة تضاعف البطء.
5. يبني Render المشروع ويطبّق ترحيلات قاعدة البيانات. البناء يأخذ 5–10 دقائق.

## الخطوة 4: تعبئة البيانات التجريبية بكلمات مرور قوية

تُشغَّل **مرة واحدة من جهازك**. الأمر يكتب كلمات المرور في ملف على جهازك فقط، خارج المشروع.

في PowerShell داخل مجلد `backend`:

```powershell
$env:DATABASE_URL = "<الـService URI>"
```

مع Aiven فقط: احفظ الشهادة في ملف `C:\src\aiven-ca.pem`، ثم:

```powershell
$env:DATABASE_CA_CERT = Get-Content C:\src\aiven-ca.pem -Raw
```

```powershell
$env:SEED_PASSWORDS = "random"; $env:SEED_CREDENTIALS_FILE = "C:\src\traffic-demo-credentials.txt"
```

```powershell
npx prisma migrate deploy; npm run db:seed
```

بعدها افتح `C:\src\traffic-demo-credentials.txt`، ففيه كلمات المرور:
- `admin` و`licenses` و`exams` وغيرها للمنصة الإدارية.
- الأرقام الوظيفية لتطبيق رجل المرور.
- كلمة مرور مشتركة لحسابات المواطنين، مثل `0912345678`.

**أعطِ كلمات المرور فقط لمن تريد أن يدخل.** لا تضعها في README ولا في GitHub.

## الخطوة 5: التجربة

افتح الرابط، ثم كل واجهة من صفحة البداية.

| الفحص | الرابط | النتيجة المتوقعة |
|---|---|---|
| صحة الخادم | `https://<الرابط>/health` | `{"status":"ok","db":"ok"}` |
| الواجهات | صفحة البداية | تفتح الواجهات الثلاث |

**إن فشل شيء:** صفحة الخدمة في Render ← **Logs**. كل خطأ يحمل `x-request-id` تستطيع البحث به.

---

## تحديث النسخة المنشورة

| ما تغيّر | ما تفعله |
|---|---|
| **الخادم أو المنصة الإدارية** | ارفع التعديل إلى GitHub، فيعيد Render النشر تلقائياً |
| **تطبيقا Flutter** | Render لا يملك Flutter، لذلك تُبنى نسخة الويب على جهازك وتُرفع جاهزة إلى `backend/public`. استخدم الأمرين أدناه، ثم ارفع التعديل |

أمرا بناء تطبيقي Flutter (من مجلد `mobile/app`):

```powershell
flutter build web -t lib/main_citizen.dart --base-href /citizen/ --dart-define=DATA_SOURCE=http --dart-define=API_URL= -o ../../backend/public/citizen
```

```powershell
flutter build web -t lib/main_police.dart --base-href /officer/ --dart-define=DATA_SOURCE=http --dart-define=API_URL= -o ../../backend/public/officer
```

`API_URL` الفارغ يعني «نفس الرابط الذي فُتح منه التطبيق».

## ما يختلف في النسخة المنشورة عن التطوير

- **كلمات المرور:** عشوائية وقوية، وليست كلمات README التجريبية.
- **رمز الاستعادة الثابت `123456` معطّل.** لا يوجد مزوّد SMS، لذلك لا تعمل استعادة كلمة المرور عبر الهاتف في النسخة المنشورة. إن ضاعت كلمات المرور، أعد الخطوة 4 بعد `$env:SEED_FORCE = "1"`، فتتولّد كلمات جديدة. تنبيه: هذا يمسح البيانات ويعيد تعبئتها.
- **فحوص عند التشغيل:** الخادم يرفض العمل إن بقيت الأسرار الافتراضية، أو كان `JWT_SECRET` = `QR_SECRET`.
- **الملفات المرفوعة** محفوظة في قاعدة البيانات، فلا تضيع عند إعادة تشغيل الخادم المجاني.
- **حدود الطلبات وقفل الحسابات** تعمل بعنوان الزائر الحقيقي خلف موزّع Render (`TRUST_PROXY`).
